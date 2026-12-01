package br.ufba.vetcare.application

import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component

/**
 * Varre a fila de espera a cada minuto e cria alertas para a recepção
 * quando o limite configurado é ultrapassado.
 */
@Component
@ConditionalOnProperty(
    prefix = "app.alertas",
    name = ["agendamento"],
    havingValue = "true",
    matchIfMissing = true,
)
class AlertaScheduler(private val service: AlertaService) {

    private val log = LoggerFactory.getLogger(javaClass)

    @Scheduled(fixedDelay = 60_000, initialDelay = 45_000)
    fun executar() {
        val criados = service.avaliarEsperas()
        if (criados > 0) {
            log.info("Alertas de espera criados: {}", criados)
        }
    }
}
