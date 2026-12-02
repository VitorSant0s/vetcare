package br.ufba.vetcare.application

import br.ufba.vetcare.api.dto.ConfiguracaoPagamentoRequest
import br.ufba.vetcare.api.dto.ConfiguracaoPagamentoResposta
import br.ufba.vetcare.application.exception.RecursoNaoEncontradoException
import br.ufba.vetcare.application.exception.RegraNegocioException
import br.ufba.vetcare.domain.ConfiguracaoPagamentoVeterinario
import br.ufba.vetcare.domain.FormaPagamento
import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.domain.repository.ConfiguracaoPagamentoVeterinarioRepository
import br.ufba.vetcare.domain.repository.UsuarioRepository
import br.ufba.vetcare.infrastructure.security.UsuarioAutenticado
import org.springframework.security.access.AccessDeniedException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant

/**
 * Formas de pagamento aceitas pelo veterinário e dados para o PIX.
 *
 * Veterinário sem configuração continua com todas as formas tradicionais
 * disponíveis no caixa, mas sem QR Code PIX até cadastrar uma chave.
 */
@Service
class ConfiguracaoPagamentoService(
    private val repository: ConfiguracaoPagamentoVeterinarioRepository,
    private val usuarioRepository: UsuarioRepository,
    private val auditoriaService: AuditoriaService,
) {

    @Transactional(readOnly = true)
    fun buscar(veterinarioId: Long, solicitante: UsuarioAutenticado): ConfiguracaoPagamentoResposta {
        val veterinario = obterVeterinario(veterinarioId)
        autorizarLeitura(veterinarioId, solicitante)
        val config = repository.findByVeterinarioId(veterinarioId).orElse(null)
        return resposta(veterinarioId, veterinario.nome, config)
    }

    @Transactional
    fun salvar(
        veterinarioId: Long,
        request: ConfiguracaoPagamentoRequest,
        solicitante: UsuarioAutenticado,
    ): ConfiguracaoPagamentoResposta {
        val veterinario = obterVeterinario(veterinarioId)
        autorizarEscrita(veterinarioId, solicitante)

        val metodos = request.metodos.distinct()
        if (metodos.isEmpty()) {
            throw RegraNegocioException("Selecione ao menos uma forma de pagamento.")
        }
        val pix = metodos.contains(FormaPagamento.PIX)
        val chave = request.pixChave?.trim()?.takeIf { it.isNotEmpty() }
        if (pix && chave == null) {
            throw RegraNegocioException("Informe a chave PIX para aceitar PIX.")
        }

        val config = repository.findByVeterinarioId(veterinarioId).orElseGet {
            ConfiguracaoPagamentoVeterinario(veterinario = veterinario)
        }
        config.metodos = metodos.joinToString(",") { it.name }
        config.pixChave = chave
        config.pixNome = request.pixNome?.trim()?.takeIf { it.isNotEmpty() }
            ?: if (pix) veterinario.nome else null
        config.pixCidade = request.pixCidade?.trim()?.takeIf { it.isNotEmpty() }
            ?: if (pix) "SALVADOR" else null
        config.atualizadoEm = Instant.now()
        val salva = repository.save(config)

        auditoriaService.registrar(
            acao = "CONFIGURACAO_PAGAMENTO_ALTERADA",
            entidade = "Usuario",
            entidadeId = veterinarioId,
            detalhes = "Métodos: ${metodos.joinToString(", ") { it.descricao }}",
        )
        return resposta(veterinarioId, veterinario.nome, salva)
    }

    @Transactional(readOnly = true)
    fun exigirPix(veterinarioId: Long): ConfiguracaoPagamentoVeterinario {
        val config = repository.findByVeterinarioId(veterinarioId)
            .orElseThrow { RegraNegocioException("O veterinário não configurou o PIX.") }
        val metodos = metodosDe(config)
        if (!metodos.contains(FormaPagamento.PIX) || config.pixChave.isNullOrBlank()) {
            throw RegraNegocioException("O veterinário não aceita PIX no momento.")
        }
        return config
    }

    private fun metodosDe(config: ConfiguracaoPagamentoVeterinario): Set<FormaPagamento> =
        config.metodos.split(",")
            .mapNotNull { nome -> FormaPagamento.entries.firstOrNull { it.name == nome.trim() } }
            .toSet()

    private fun resposta(
        veterinarioId: Long,
        veterinarioNome: String,
        config: ConfiguracaoPagamentoVeterinario?,
    ): ConfiguracaoPagamentoResposta {
        if (config == null) {
            return ConfiguracaoPagamentoResposta(
                veterinarioId = veterinarioId,
                veterinarioNome = veterinarioNome,
                configurado = false,
                metodos = FormaPagamento.entries.map { it.name },
                pixAtivo = false,
                pixChave = null,
                pixNome = null,
                pixCidade = null,
            )
        }
        val metodos = metodosDe(config)
        val efetivos = if (metodos.isEmpty()) FormaPagamento.entries.toSet() else metodos
        return ConfiguracaoPagamentoResposta(
            veterinarioId = veterinarioId,
            veterinarioNome = veterinarioNome,
            configurado = true,
            metodos = efetivos.map { it.name },
            pixAtivo = efetivos.contains(FormaPagamento.PIX) && !config.pixChave.isNullOrBlank(),
            pixChave = config.pixChave,
            pixNome = config.pixNome,
            pixCidade = config.pixCidade,
        )
    }

    private fun obterVeterinario(id: Long) =
        usuarioRepository.findById(id)
            .orElseThrow { RecursoNaoEncontradoException("Veterinário não encontrado.") }
            .also {
                if (it.perfil != Perfil.VETERINARIO) {
                    throw RegraNegocioException("O usuário informado não é um veterinário.")
                }
            }

    private fun autorizarLeitura(veterinarioId: Long, solicitante: UsuarioAutenticado) {
        val permitido = solicitante.perfil == Perfil.ADMINISTRADOR ||
            solicitante.perfil == Perfil.RECEPCIONISTA ||
            (solicitante.perfil == Perfil.VETERINARIO && solicitante.id == veterinarioId)
        if (!permitido) {
            throw AccessDeniedException("Você não pode consultar o pagamento deste veterinário.")
        }
    }

    private fun autorizarEscrita(veterinarioId: Long, solicitante: UsuarioAutenticado) {
        val permitido = solicitante.perfil == Perfil.ADMINISTRADOR ||
            (solicitante.perfil == Perfil.VETERINARIO && solicitante.id == veterinarioId)
        if (!permitido) {
            throw AccessDeniedException("Você não pode alterar o pagamento deste veterinário.")
        }
    }
}
