package br.ufba.vetcare.application

import br.ufba.vetcare.api.dto.AlertaResposta
import br.ufba.vetcare.api.dto.AlertaEsperaResposta
import br.ufba.vetcare.application.exception.RecursoNaoEncontradoException
import br.ufba.vetcare.domain.Alerta
import br.ufba.vetcare.domain.EtapaTriagem
import br.ufba.vetcare.domain.StatusConsulta
import br.ufba.vetcare.domain.repository.AlertaRepository
import br.ufba.vetcare.domain.repository.ConsultaRepository
import br.ufba.vetcare.infrastructure.security.UsuarioAutenticado
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Duration
import java.time.Instant

/**
 * Alertas internos da recepção.
 *
 * O limite é configurável pela administração. A varredura considera apenas as
 * etapas de espera (chegou e aguardando), que são onde o paciente fica parado
 * antes do atendimento.
 */
@Service
class AlertaService(
    private val alertaRepository: AlertaRepository,
    private val consultaRepository: ConsultaRepository,
    private val configuracaoService: ConfiguracaoService,
    private val usuarioRepository: br.ufba.vetcare.domain.repository.UsuarioRepository,
) {

    private val etapasDeEspera = setOf(EtapaTriagem.CHEGOU, EtapaTriagem.AGUARDANDO)

    @Transactional(readOnly = true)
    fun listar(): List<AlertaResposta> =
        alertaRepository.findTop50ByOrderByCriadoEmDesc().map(AlertaResposta::de)

    @Transactional(readOnly = true)
    fun contarNaoLidos(): Long = alertaRepository.countByLidoEmIsNull()

    @Transactional
    fun marcarLido(id: Long, usuario: UsuarioAutenticado?): AlertaResposta {
        val alerta = alertaRepository.findById(id)
            .orElseThrow { RecursoNaoEncontradoException("Alerta não encontrado.") }
        if (alerta.lidoEm == null) {
            alerta.lidoEm = Instant.now()
            alerta.lidoPor = usuario?.id?.let { usuarioRepository.getReferenceById(it) }
            alertaRepository.save(alerta)
        }
        return AlertaResposta.de(alerta)
    }

    @Transactional
    fun marcarTodosLidos(usuario: UsuarioAutenticado?): Int {
        val pendentes = alertaRepository.findByLidoEmIsNull()
        val agora = Instant.now()
        val referencia = usuario?.id?.let { usuarioRepository.getReferenceById(it) }
        pendentes.forEach {
            it.lidoEm = agora
            it.lidoPor = referencia
        }
        alertaRepository.saveAll(pendentes)
        return pendentes.size
    }

    /**
     * Cria um alerta por consulta/etapa quando a espera passa do limite.
     * Idempotente: a chave única (consulta, etapa) impede repetição.
     */
    @Transactional
    fun avaliarEsperas(): Int {
        val limite = configuracaoService.alertaEsperaMinutos()
        val agora = Instant.now()
        val corte = agora.minus(Duration.ofMinutes(limite.toLong()))
        var criados = 0

        for (consulta in consultaRepository.listarComEtapa()) {
            if (consulta.status != StatusConsulta.AGENDADA) continue
            val etapa = consulta.etapa ?: continue
            if (etapa !in etapasDeEspera) continue
            val desde = consulta.etapaEm ?: continue
            if (desde.isAfter(corte)) continue
            if (alertaRepository.existsByConsultaIdAndEtapa(consulta.id!!, etapa)) continue

            val minutos = Duration.between(desde, agora).toMinutes()
            alertaRepository.save(
                Alerta(
                    consulta = consulta,
                    etapa = etapa,
                    mensagem = "${consulta.animal.nome} está em ${rotulo(etapa)} há " +
                        "${minutos} minutos (limite configurado: ${limite}).",
                ),
            )
            criados++
        }
        return criados
    }

    fun configuracaoAtual(): AlertaEsperaResposta =
        AlertaEsperaResposta(configuracaoService.alertaEsperaMinutos())

    private fun rotulo(etapa: EtapaTriagem) = when (etapa) {
        EtapaTriagem.CHEGOU -> "recepção"
        EtapaTriagem.AGUARDANDO -> "espera"
        EtapaTriagem.ATENDENDO -> "atendimento"
        EtapaTriagem.PRONTO -> "alta"
    }
}
