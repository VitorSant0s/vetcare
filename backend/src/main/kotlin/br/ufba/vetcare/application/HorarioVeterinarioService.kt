package br.ufba.vetcare.application

import br.ufba.vetcare.api.dto.HorarioVeterinarioRequest
import br.ufba.vetcare.api.dto.HorarioVeterinarioResposta
import br.ufba.vetcare.api.dto.HorariosVeterinarioRequest
import br.ufba.vetcare.api.dto.HorariosVeterinarioResposta
import br.ufba.vetcare.application.exception.ConflitoException
import br.ufba.vetcare.application.exception.RecursoNaoEncontradoException
import br.ufba.vetcare.application.exception.RegraNegocioException
import br.ufba.vetcare.domain.HorarioVeterinario
import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.domain.StatusConsulta
import br.ufba.vetcare.domain.repository.ConsultaRepository
import br.ufba.vetcare.domain.repository.HorarioVeterinarioRepository
import br.ufba.vetcare.domain.repository.UsuarioRepository
import br.ufba.vetcare.infrastructure.security.UsuarioAutenticado
import org.springframework.cache.annotation.CacheEvict
import org.springframework.security.access.AccessDeniedException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.format.DateTimeFormatter

/**
 * Disponibilidade semanal recorrente do veterinário.
 *
 * Sem nenhuma janela cadastrada, o serviço usa o horário padrão da clínica
 * (08:00–18:00) para preservar o comportamento anterior. A partir da primeira
 * janela, valem exatamente os dias e horários cadastrados.
 */
@Service
class HorarioVeterinarioService(
    private val repository: HorarioVeterinarioRepository,
    private val usuarioRepository: UsuarioRepository,
    private val consultaRepository: ConsultaRepository,
    private val auditoriaService: AuditoriaService,
) {

    companion object {
        val ABERTURA: LocalTime = LocalTime.of(8, 0)
        val FECHAMENTO: LocalTime = LocalTime.of(18, 0)
        const val INTERVALO_MINUTOS = 30L
        private val HORA = DateTimeFormatter.ofPattern("HH:mm")
        private val DATA_HORA = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")
    }

    @Transactional(readOnly = true)
    fun listar(veterinarioId: Long, solicitante: UsuarioAutenticado): HorariosVeterinarioResposta {
        val veterinario = obterVeterinario(veterinarioId)
        autorizar(veterinarioId, solicitante)
        val janelas = repository.findByVeterinarioIdOrderByDiaSemanaAscHoraInicioAsc(veterinarioId)
        return resposta(veterinario.id ?: veterinarioId, veterinario.nome, janelas)
    }

    @Transactional
    @CacheEvict(cacheNames = ["agenda"], allEntries = true)
    fun salvar(
        veterinarioId: Long,
        request: HorariosVeterinarioRequest,
        solicitante: UsuarioAutenticado,
    ): HorariosVeterinarioResposta {
        val veterinario = obterVeterinario(veterinarioId)
        autorizar(veterinarioId, solicitante)
        val janelas = normalizar(request.janelas)
        validarSobreposicoes(janelas)
        validarConsultasFuturas(veterinarioId, janelas)

        repository.deleteByVeterinarioId(veterinarioId)
        repository.flush()
        val salvas = janelas.map {
            repository.save(
                HorarioVeterinario(
                    veterinario = veterinario,
                    diaSemana = it.diaSemana,
                    horaInicio = it.inicio,
                    horaFim = it.fim,
                    ativo = true,
                    atualizadoEm = Instant.now(),
                ),
            )
        }
        auditoriaService.registrar(
            acao = "HORARIOS_VETERINARIO_ALTERADOS",
            entidade = "Usuario",
            entidadeId = veterinarioId,
            detalhes = "${salvas.size} janela(s) semanal(is)",
        )
        return resposta(veterinarioId, veterinario.nome, salvas)
    }

    /** Janelas ativas do dia; null significa que o veterinário usa o padrão. */
    @Transactional(readOnly = true)
    fun janelasDoDia(veterinarioId: Long, diaSemana: Int): List<HorarioVeterinario>? {
        if (!repository.existsByVeterinarioIdAndAtivoTrue(veterinarioId)) return null
        return repository.findByVeterinarioIdAndDiaSemanaAndAtivoTrueOrderByHoraInicioAsc(
            veterinarioId,
            diaSemana,
        )
    }

    @Transactional(readOnly = true)
    fun trabalhaNoHorario(veterinarioId: Long, dataHora: LocalDateTime): Boolean {
        val janelas = janelasDoDia(veterinarioId, dataHora.dayOfWeek.value)
        if (janelas == null) {
            return !dataHora.toLocalTime().isBefore(ABERTURA) &&
                dataHora.toLocalTime().isBefore(FECHAMENTO)
        }
        val hora = dataHora.toLocalTime()
        return janelas.any { hora >= it.horaInicio && hora < it.horaFim }
    }

    private data class Janela(val diaSemana: Int, val inicio: LocalTime, val fim: LocalTime)

    private fun normalizar(request: List<HorarioVeterinarioRequest>): List<Janela> {
        val janelas = request.filter { it.ativo }.map { item ->
            val dia = item.diaSemana
                ?: throw RegraNegocioException("Informe o dia da semana.")
            if (dia !in 1..7) throw RegraNegocioException("Dia da semana inválido.")
            val inicio = parseHora(item.inicio, "início")
            val fim = parseHora(item.fim, "fim")
            if (!inicio.isBefore(fim)) {
                throw RegraNegocioException("O horário final deve ser posterior ao inicial.")
            }
            if (inicio.minute % INTERVALO_MINUTOS.toInt() != 0 || fim.minute % INTERVALO_MINUTOS.toInt() != 0) {
                throw RegraNegocioException("Os horários devem ser múltiplos de 30 minutos.")
            }
            if (inicio.isBefore(ABERTURA) || fim.isAfter(FECHAMENTO)) {
                throw RegraNegocioException("Os horários devem ficar entre 08:00 e 18:00.")
            }
            if (fim.toSecondOfDay() - inicio.toSecondOfDay() < INTERVALO_MINUTOS.toInt() * 60) {
                throw RegraNegocioException("Cada janela precisa ter ao menos 30 minutos.")
            }
            Janela(dia, inicio, fim)
        }
        return janelas.sortedWith(compareBy({ it.diaSemana }, { it.inicio }))
    }

    private fun validarSobreposicoes(janelas: List<Janela>) {
        janelas.groupBy { it.diaSemana }.forEach { (dia, doDia) ->
            doDia.sortedBy { it.inicio }.zipWithNext().forEach { (atual, proxima) ->
                if (proxima.inicio < atual.fim) {
                    throw ConflitoException(
                        "As janelas de ${nomeDia(dia)} se sobrepõem. Ajuste os horários.",
                    )
                }
            }
        }
    }

    private fun validarConsultasFuturas(veterinarioId: Long, janelas: List<Janela>) {
        // Sem janelas, o fallback 08:00–18:00 cobre todo o expediente.
        if (janelas.isEmpty()) return

        val futuras = consultaRepository
            .findByVeterinarioIdAndStatusAndDataHoraAfterOrderByDataHoraAsc(
                veterinarioId,
                StatusConsulta.AGENDADA,
                LocalDateTime.now(),
            )
        val conflitos = futuras.filter { consulta ->
            val hora = consulta.dataHora.toLocalTime()
            janelas.none { it.diaSemana == consulta.dataHora.dayOfWeek.value && hora >= it.inicio && hora < it.fim }
        }
        if (conflitos.isNotEmpty()) {
            val exemplos = conflitos.take(3).joinToString(", ") { it.dataHora.format(DATA_HORA) }
            val restante = if (conflitos.size > 3) " e mais ${conflitos.size - 3}" else ""
            throw ConflitoException(
                "A nova disponibilidade deixa ${conflitos.size} consulta(s) fora do horário: " +
                    "$exemplos$restante. Cancele ou remarque antes de alterar.",
            )
        }
    }

    private fun parseHora(valor: String, campo: String): LocalTime =
        runCatching { LocalTime.parse(valor.trim()) }.getOrElse {
            throw RegraNegocioException("Horário de $campo inválido. Use HH:mm.")
        }

    private fun obterVeterinario(id: Long) =
        usuarioRepository.findById(id)
            .orElseThrow { RecursoNaoEncontradoException("Veterinário não encontrado.") }
            .also {
                if (it.perfil != Perfil.VETERINARIO) {
                    throw RegraNegocioException("O usuário informado não é um veterinário.")
                }
            }

    private fun autorizar(veterinarioId: Long, solicitante: UsuarioAutenticado) {
        val permitido = solicitante.perfil == Perfil.ADMINISTRADOR ||
            (solicitante.perfil == Perfil.VETERINARIO && solicitante.id == veterinarioId)
        if (!permitido) {
            throw AccessDeniedException("Você não pode alterar a disponibilidade deste veterinário.")
        }
    }

    private fun resposta(
        veterinarioId: Long,
        veterinarioNome: String,
        janelas: List<HorarioVeterinario>,
    ): HorariosVeterinarioResposta =
        HorariosVeterinarioResposta(
            veterinarioId = veterinarioId,
            veterinarioNome = veterinarioNome,
            usaPadrao = janelas.isEmpty(),
            janelas = janelas.map {
                HorarioVeterinarioResposta(
                    id = it.id ?: 0,
                    diaSemana = it.diaSemana,
                    inicio = it.horaInicio.format(HORA),
                    fim = it.horaFim.format(HORA),
                    ativo = it.ativo,
                )
            },
        )

    private fun nomeDia(dia: Int) = when (dia) {
        1 -> "segunda-feira"
        2 -> "terça-feira"
        3 -> "quarta-feira"
        4 -> "quinta-feira"
        5 -> "sexta-feira"
        6 -> "sábado"
        else -> "domingo"
    }
}
