package br.ufba.vetcare.application

import br.ufba.vetcare.api.dto.ConsultaRequest
import br.ufba.vetcare.api.dto.ConsultaResposta
import br.ufba.vetcare.application.exception.ConflitoException
import br.ufba.vetcare.application.exception.RecursoNaoEncontradoException
import br.ufba.vetcare.application.exception.RegraNegocioException
import br.ufba.vetcare.domain.Consulta
import br.ufba.vetcare.domain.EtapaTriagem
import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.domain.StatusConsulta
import br.ufba.vetcare.domain.repository.AnimalRepository
import br.ufba.vetcare.domain.repository.BloqueioAgendaRepository
import br.ufba.vetcare.domain.repository.ConsultaRepository
import br.ufba.vetcare.domain.repository.TutorRepository
import br.ufba.vetcare.domain.repository.UsuarioRepository
import org.springframework.cache.annotation.CacheEvict
import org.springframework.cache.annotation.Cacheable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDateTime

@Service
class ConsultaService(
    private val repository: ConsultaRepository,
    private val animalRepository: AnimalRepository,
    private val tutorRepository: TutorRepository,
    private val usuarioRepository: UsuarioRepository,
    private val bloqueioAgendaRepository: BloqueioAgendaRepository,
    private val disponibilidadeService: DisponibilidadeService,
    private val auditoriaService: AuditoriaService,
) {

    /**
     * REQ07 - Agendar Consulta. Valida vínculo animal/tutor e conflito de horário do veterinário.
     */
    @Transactional
    @CacheEvict(cacheNames = ["agenda", "prontuario"], allEntries = true)
    fun agendar(request: ConsultaRequest): ConsultaResposta {
        val animalId = request.animalId ?: throw RegraNegocioException("Selecione o animal.")
        val tutorId = request.tutorId ?: throw RegraNegocioException("Selecione o tutor.")
        val veterinarioId = request.veterinarioId ?: throw RegraNegocioException("Selecione o veterinário.")
        val dataHora = (request.dataHora ?: throw RegraNegocioException("Informe a data e o horário."))
            .withSecond(0)
            .withNano(0)

        val animal = animalRepository.findById(animalId)
            .orElseThrow { RecursoNaoEncontradoException("Animal não encontrado.") }
        if (!animal.ativo) {
            throw RegraNegocioException("O animal informado está inativo.")
        }
        val tutor = tutorRepository.findById(tutorId)
            .orElseThrow { RecursoNaoEncontradoException("Tutor não encontrado.") }
        if (animal.tutor.id != tutor.id) {
            throw RegraNegocioException("O animal selecionado não pertence ao tutor informado.")
        }
        val veterinario = usuarioRepository.findById(veterinarioId)
            .orElseThrow { RecursoNaoEncontradoException("Veterinário não encontrado.") }
        if (veterinario.perfil != Perfil.VETERINARIO) {
            throw RegraNegocioException("O profissional selecionado não é um veterinário.")
        }
        if (!veterinario.ativo) {
            throw RegraNegocioException("O veterinário informado está inativo.")
        }
        if (!dataHora.isAfter(LocalDateTime.now())) {
            throw RegraNegocioException("A consulta deve ser agendada para uma data e horário futuros.")
        }
        bloqueioAgendaRepository.findByVeterinarioIdAndData(veterinarioId, dataHora.toLocalDate())
            .ifPresent {
                throw ConflitoException("O veterinário bloqueou este dia: ${it.motivo}")
            }
        if (!disponibilidadeService.horarioPermitido(dataHora, veterinarioId)) {
            throw ConflitoException("Horário fora da disponibilidade do veterinário.")
        }
        if (repository.existsByVeterinarioIdAndDataHoraAndStatusNot(veterinarioId, dataHora, StatusConsulta.CANCELADA)) {
            throw ConflitoException("O veterinário já possui uma consulta neste horário.")
        }

        val consulta = try {
            repository.save(
                Consulta(
                    animal = animal,
                    tutor = tutor,
                    veterinario = veterinario,
                    dataHora = dataHora,
                    horarioAtivo = dataHora,
                    observacoes = request.observacoes?.trim()?.takeIf { it.isNotEmpty() },
                ),
            )
        } catch (_: org.springframework.dao.DataIntegrityViolationException) {
            // Corrida entre duas requisições: a constraint única do banco decide.
            throw ConflitoException("O veterinário já possui uma consulta neste horário.")
        }
        auditoriaService.registrar(
            acao = "CONSULTA_AGENDADA",
            entidade = "Consulta",
            entidadeId = consulta.id,
            detalhes = "Animal ${animal.nome} com ${veterinario.nome} em $dataHora",
        )
        return ConsultaResposta.de(consulta)
    }

    /**
     * Visão de agenda usada pela Sprint 1 para comprovar o REQ07. A consulta completa
     * por dia/semana/profissional (REQ09) fica para a próxima sprint.
     */
    @Transactional(readOnly = true)
    @Cacheable(
        cacheNames = ["agenda"],
        key = "#inicio.toString() + ':' + #fim.toString() + ':' + (#veterinarioId ?: 0)",
    )
    fun listarAgenda(inicio: LocalDateTime, fim: LocalDateTime, veterinarioId: Long?): List<ConsultaResposta> {
        if (fim.isBefore(inicio)) {
            throw RegraNegocioException("O fim do período deve ser posterior ao início.")
        }
        return repository.listarAgenda(inicio, fim, veterinarioId).map(ConsultaResposta::de)
    }

    fun referencia(id: Long): br.ufba.vetcare.domain.Consulta = repository.getReferenceById(id)

    /**
     * Histórico de consultas de um animal. Usado pela recepção, que não acessa
     * o prontuário clínico: retorna apenas agenda, veterinário e situação.
     */
    @Transactional(readOnly = true)
    fun listarPorAnimal(animalId: Long): List<ConsultaResposta> =
        repository.findByAnimalIdOrderByDataHoraDesc(animalId).map(ConsultaResposta::de)

    /** Consultas de um tutor, usadas no caixa para escolher o que está sendo pago. */
    @Transactional(readOnly = true)
    fun listarPorTutor(tutorId: Long): List<ConsultaResposta> =
        repository.findByTutorIdOrderByDataHoraDesc(tutorId).map(ConsultaResposta::de)

    @Transactional(readOnly = true)
    fun buscar(id: Long, veterinarioId: Long? = null): ConsultaResposta {
        val consulta = if (veterinarioId != null) {
            repository.findByIdAndVeterinarioId(id, veterinarioId)
        } else {
            repository.findById(id).orElse(null)
        } ?: throw RecursoNaoEncontradoException("Consulta não encontrada.")
        return ConsultaResposta.de(consulta)
    }

    /**
     * REQ08 - Cancelar Consulta. Libera o horário do veterinário e preserva o motivo.
     */
    @Transactional
    @CacheEvict(cacheNames = ["agenda", "prontuario"], allEntries = true)
    fun cancelar(id: Long, motivo: String?, solicitante: br.ufba.vetcare.infrastructure.security.UsuarioAutenticado? = null): ConsultaResposta {
        val consulta = repository.findById(id)
            .orElseThrow { RecursoNaoEncontradoException("Consulta não encontrada.") }
        if (solicitante?.perfil == Perfil.VETERINARIO && consulta.veterinario.id != solicitante.id) {
            throw org.springframework.security.access.AccessDeniedException(
                "Você só pode cancelar as suas próprias consultas.",
            )
        }
        if (consulta.status != StatusConsulta.AGENDADA) {
            throw RegraNegocioException("Somente consultas agendadas podem ser canceladas.")
        }
        consulta.status = StatusConsulta.CANCELADA
        consulta.horarioAtivo = null
        consulta.etapa = null
        consulta.etapaEm = null
        consulta.motivoCancelamento = motivo?.trim()?.takeIf { it.isNotEmpty() }
        consulta.canceladaEm = java.time.Instant.now()
        val salva = repository.save(consulta)
        auditoriaService.registrar(
            acao = "CONSULTA_CANCELADA",
            entidade = "Consulta",
            entidadeId = id,
            detalhes = consulta.motivoCancelamento,
        )
        return ConsultaResposta.de(salva)
    }

    /**
     * Move o animal entre as etapas da recepção (chegou, triagem, atendimento, alta, caixa).
     * Etapa nula devolve a consulta à agenda, desfazendo o check-in.
     */
    @Transactional
    @CacheEvict(cacheNames = ["agenda", "prontuario"], allEntries = true)
    fun definirEtapa(
        id: Long,
        etapa: EtapaTriagem?,
        solicitante: br.ufba.vetcare.infrastructure.security.UsuarioAutenticado? = null,
    ): ConsultaResposta {
        val consulta = repository.findById(id)
            .orElseThrow { RecursoNaoEncontradoException("Consulta não encontrada.") }
        if (solicitante?.perfil == Perfil.VETERINARIO && consulta.veterinario.id != solicitante.id) {
            throw org.springframework.security.access.AccessDeniedException(
                "Você só pode mover as suas próprias consultas.",
            )
        }
        if (consulta.status != StatusConsulta.AGENDADA) {
            throw RegraNegocioException("Somente consultas em aberto podem mudar de etapa.")
        }
        if (consulta.etapa == etapa) {
            return ConsultaResposta.de(consulta)
        }
        consulta.etapa = etapa
        consulta.etapaEm = if (etapa == null) null else java.time.Instant.now()
        val salva = repository.save(consulta)
        auditoriaService.registrar(
            acao = "CONSULTA_ETAPA",
            entidade = "Consulta",
            entidadeId = id,
            detalhes = "Etapa: ${etapa?.name ?: "AGENDADA"}",
        )
        return ConsultaResposta.de(salva)
    }
}
