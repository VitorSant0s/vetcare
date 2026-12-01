package br.ufba.vetcare.application

import br.ufba.vetcare.application.exception.RegraNegocioException
import br.ufba.vetcare.domain.Configuracao
import br.ufba.vetcare.domain.repository.ConfiguracaoRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant

/**
 * Parâmetros da clínica que a administração ajusta em tempo de execução.
 */
@Service
class ConfiguracaoService(
    private val repository: ConfiguracaoRepository,
    private val auditoriaService: AuditoriaService,
) {

    companion object {
        const val CHAVE_ALERTA_ESPERA = "alerta_espera_minutos"
        const val ESPERA_PADRAO = 20
        const val ESPERA_MINIMA = 1
        const val ESPERA_MAXIMA = 240
    }

    @Transactional(readOnly = true)
    fun alertaEsperaMinutos(): Int =
        repository.findById(CHAVE_ALERTA_ESPERA)
            .map { it.valor.toIntOrNull() ?: ESPERA_PADRAO }
            .orElse(ESPERA_PADRAO)

    @Transactional
    fun definirAlertaEspera(minutos: Int): Int {
        if (minutos !in ESPERA_MINIMA..ESPERA_MAXIMA) {
            throw RegraNegocioException(
                "O limite de espera deve ficar entre $ESPERA_MINIMA e $ESPERA_MAXIMA minutos.",
            )
        }
        val configuracao = repository.findById(CHAVE_ALERTA_ESPERA)
            .orElse(Configuracao(chave = CHAVE_ALERTA_ESPERA))
        configuracao.valor = minutos.toString()
        configuracao.atualizadoEm = Instant.now()
        repository.save(configuracao)
        auditoriaService.registrar(
            acao = "CONFIGURACAO_ALTERADA",
            entidade = "Configuracao",
            detalhes = "Alerta de espera: $minutos minutos",
        )
        return minutos
    }
}
