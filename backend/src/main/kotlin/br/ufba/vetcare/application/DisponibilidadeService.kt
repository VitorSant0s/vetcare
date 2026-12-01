package br.ufba.vetcare.application

import br.ufba.vetcare.api.dto.HorarioDisponivelResposta
import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.domain.StatusConsulta
import br.ufba.vetcare.domain.StatusSolicitacao
import br.ufba.vetcare.domain.repository.BloqueioAgendaRepository
import br.ufba.vetcare.domain.repository.ConsultaRepository
import br.ufba.vetcare.domain.repository.SolicitacaoAgendamentoRepository
import br.ufba.vetcare.domain.repository.UsuarioRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.format.DateTimeFormatter

/**
 * Disponibilidade da agenda para o portal do cliente.
 *
 * Capacidade de um horário = veterinários ativos no dia (menos bloqueios)
 * menos consultas marcadas e pedidos pendentes naquele horário.
 * Pedidos pendentes contam como reserva provisória para reduzir overbooking.
 */
@Service
class DisponibilidadeService(
    private val usuarioRepository: UsuarioRepository,
    private val consultaRepository: ConsultaRepository,
    private val solicitacaoRepository: SolicitacaoAgendamentoRepository,
    private val bloqueioAgendaRepository: BloqueioAgendaRepository,
) {

    companion object {
        val ABERTURA: LocalTime = LocalTime.of(8, 0)
        val FECHAMENTO: LocalTime = LocalTime.of(18, 0)
        const val INTERVALO_MINUTOS = 30L
        private val FORMATO = DateTimeFormatter.ofPattern("HH:mm")
    }

    @Transactional(readOnly = true)
    fun horariosDoDia(
        data: LocalDate,
        veterinarioId: Long? = null,
    ): List<HorarioDisponivelResposta> {
        val vets = usuarioRepository.findAllByPerfilAndAtivoTrue(Perfil.VETERINARIO)
        if (vets.isEmpty()) return emptyList()
        if (veterinarioId != null && vets.none { it.id == veterinarioId }) return emptyList()

        val bloqueados = bloqueioAgendaRepository.findByData(data)
            .mapNotNull { it.veterinario.id }
            .toSet()
        val capacidade = if (veterinarioId != null) {
            if (veterinarioId in bloqueados) 0 else 1
        } else {
            (vets.size - bloqueados.size).coerceAtLeast(0)
        }

        val consultasDoDia = consultaRepository
            .listarAgenda(data.atStartOfDay(), data.plusDays(1).atStartOfDay(), veterinarioId)
            .filter { it.status != StatusConsulta.CANCELADA }

        val ocupados = consultasDoDia
            .groupBy { it.dataHora.toLocalTime() }
            .mapValues { (_, lista) -> lista.mapNotNull { it.veterinario.id }.toSet().size }

        val pendentes = solicitacaoRepository
            .findByStatusOrderByCriadoEm(StatusSolicitacao.PENDENTE)
            .filter { it.dataPreferida.toLocalDate() == data }
            .filter { veterinarioId == null || it.veterinario?.id == veterinarioId }
            .groupingBy { it.dataPreferida.toLocalTime() }
            .eachCount()

        val agora = LocalDateTime.now()
        val slots = mutableListOf<HorarioDisponivelResposta>()
        var hora = ABERTURA
        while (hora < FECHAMENTO) {
            val usados = (ocupados[hora] ?: 0) + (pendentes[hora] ?: 0)
            val passado = LocalDateTime.of(data, hora).isBefore(agora)
            slots += HorarioDisponivelResposta(
                hora = hora.format(FORMATO),
                disponivel = !passado && usados < capacidade,
            )
            hora = hora.plusMinutes(INTERVALO_MINUTOS)
        }
        return slots
    }

    @Transactional(readOnly = true)
    fun estaDisponivel(dataHora: LocalDateTime, veterinarioId: Long? = null): Boolean {
        val hora = dataHora.toLocalTime().withSecond(0).withNano(0)
        return horariosDoDia(dataHora.toLocalDate(), veterinarioId)
            .firstOrNull { it.hora == hora.format(FORMATO) }
            ?.disponivel == true
    }
}
