package br.ufba.vetcare.application

import br.ufba.vetcare.api.dto.HorarioDisponivelResposta
import br.ufba.vetcare.domain.HorarioVeterinario
import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.domain.StatusConsulta
import br.ufba.vetcare.domain.StatusSolicitacao
import br.ufba.vetcare.domain.repository.BloqueioAgendaRepository
import br.ufba.vetcare.domain.repository.ConsultaRepository
import br.ufba.vetcare.domain.repository.HorarioVeterinarioRepository
import br.ufba.vetcare.domain.repository.SolicitacaoAgendamentoRepository
import br.ufba.vetcare.domain.repository.UsuarioRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.format.DateTimeFormatter

/**
 * Disponibilidade da agenda.
 *
 * Cada veterinário tem uma disponibilidade semanal própria. Sem janelas
 * cadastradas, vale o horário padrão da clínica (08:00–18:00). Em cada slot,
 * a capacidade é a quantidade de veterinários que trabalham naquele horário,
 * descontando bloqueios, consultas e pedidos pendentes.
 */
@Service
class DisponibilidadeService(
    private val usuarioRepository: UsuarioRepository,
    private val consultaRepository: ConsultaRepository,
    private val solicitacaoRepository: SolicitacaoAgendamentoRepository,
    private val bloqueioAgendaRepository: BloqueioAgendaRepository,
    private val horarioRepository: HorarioVeterinarioRepository,
    private val horarioService: HorarioVeterinarioService,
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

        val vetsConsiderados = if (veterinarioId != null) {
            vets.filter { it.id == veterinarioId }
        } else {
            vets
        }
        val janelasPorVet = janelasPorVeterinario(vets, data.dayOfWeek.value)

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
            val capacidade = vetsConsiderados.count { vet ->
                val id = vet.id ?: return@count false
                id !in bloqueados && trabalhaNoHorario(janelasPorVet[id], hora)
            }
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

    /** Usado no agendamento manual e na aprovação: só valida a janela e o bloqueio. */
    @Transactional(readOnly = true)
    fun horarioPermitido(dataHora: LocalDateTime, veterinarioId: Long): Boolean {
        val bloqueado = bloqueioAgendaRepository
            .existsByVeterinarioIdAndData(veterinarioId, dataHora.toLocalDate())
        if (bloqueado) return false
        return horarioService.trabalhaNoHorario(veterinarioId, dataHora)
    }

    private fun janelasPorVeterinario(
        vets: List<br.ufba.vetcare.domain.Usuario>,
        diaSemana: Int,
    ): Map<Long, List<HorarioVeterinario>?> {
        val todas = horarioRepository.findByAtivoTrue()
        val porVet = todas.groupBy { it.veterinario.id }
        return vets.associate { vet ->
            val id = vet.id ?: 0
            val doVet = porVet[id]
            id to if (doVet == null) null else doVet.filter { it.diaSemana == diaSemana }
        }
    }

    /** null = veterinário sem nenhuma janela cadastrada, usa o padrão 08:00–18:00. */
    private fun trabalhaNoHorario(janelas: List<HorarioVeterinario>?, hora: LocalTime): Boolean =
        if (janelas == null) {
            !hora.isBefore(ABERTURA) && hora.isBefore(FECHAMENTO)
        } else {
            janelas.any { hora >= it.horaInicio && hora < it.horaFim }
        }
}
