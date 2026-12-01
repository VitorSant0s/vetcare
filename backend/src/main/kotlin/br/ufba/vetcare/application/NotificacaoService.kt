package br.ufba.vetcare.application

import br.ufba.vetcare.api.dto.EventoPrevistoResposta
import br.ufba.vetcare.api.dto.GrupoNotificacaoResposta
import br.ufba.vetcare.api.dto.NotificacaoResposta
import br.ufba.vetcare.api.dto.PreviaNotificacaoResposta
import br.ufba.vetcare.api.dto.ProcessamentoNotificacoesResposta
import br.ufba.vetcare.domain.Consulta
import br.ufba.vetcare.domain.Notificacao
import br.ufba.vetcare.domain.StatusConsulta
import br.ufba.vetcare.domain.StatusNotificacao
import br.ufba.vetcare.domain.TipoNotificacao
import br.ufba.vetcare.domain.Tutor
import br.ufba.vetcare.domain.Vacinacao
import br.ufba.vetcare.domain.repository.ConsultaRepository
import br.ufba.vetcare.domain.repository.NotificacaoRepository
import br.ufba.vetcare.domain.repository.VacinacaoRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.UUID

/**
 * REQ16 - Avisos ao tutor sobre consultas e vacinação.
 *
 * Um e-mail por tutor: consultas das próximas 24h e vacinas dos próximos 7 dias
 * entram no mesmo corpo. O canal é abstraído por CanalNotificacao.
 */
@Service
class NotificacaoService(
    private val repository: NotificacaoRepository,
    private val consultaRepository: ConsultaRepository,
    private val vacinacaoRepository: VacinacaoRepository,
    private val canal: CanalNotificacao,
    private val auditoriaService: AuditoriaService,
) {

    private val log = LoggerFactory.getLogger(javaClass)
    private val formato = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")
    private val formatoData = DateTimeFormatter.ofPattern("dd/MM/yyyy")

    private enum class Origem { NOVO, FILA }

    private data class Evento(
        val tutor: Tutor,
        val destinatario: String,
        val tipo: TipoNotificacao,
        val texto: String,
        val animalNome: String,
        val origem: Origem,
        val consulta: Consulta? = null,
        val vacinacao: Vacinacao? = null,
        val notificacao: Notificacao? = null,
    )

    @Transactional(readOnly = true)
    fun listar(): List<NotificacaoResposta> =
        repository.findAllByOrderByCriadoEmDesc().map(NotificacaoResposta::de)

    /**
     * Prévia do que seria enviado, agrupado por tutor. Não grava nada.
     */
    @Transactional(readOnly = true)
    fun preview(): PreviaNotificacaoResposta {
        val eventos = candidatosNovos() + eventosDaFila()
        val grupos = eventos
            .groupBy { it.tutor.id to it.destinatario }
            .map { (_, itens) ->
                GrupoNotificacaoResposta(
                    tutorId = itens.first().tutor.id ?: 0,
                    tutorNome = itens.first().tutor.nome,
                    destinatario = itens.first().destinatario,
                    assunto = ASSUNTO,
                    corpo = compor(itens),
                    eventos = itens.map {
                        EventoPrevistoResposta(
                            tipo = it.tipo.name,
                            texto = it.texto,
                            origem = it.origem.name,
                        )
                    },
                    novos = itens.count { it.origem == Origem.NOVO },
                    naFila = itens.count { it.origem == Origem.FILA },
                )
            }
            .sortedBy { it.tutorNome }

        return PreviaNotificacaoResposta(
            grupos = grupos,
            totalNovos = eventos.count { it.origem == Origem.NOVO },
            totalNaFila = eventos.count { it.origem == Origem.FILA },
            totalEnvios = grupos.size,
        )
    }

    /**
     * Aviso imediato de decisão (aprovação/recusa) ao tutor.
     * Não passa pela fila: envia na hora e registra o resultado.
     */
    @Transactional
    fun enviarDecisao(tutor: Tutor, mensagem: String, consulta: Consulta? = null): Boolean {
        val notificacao = repository.save(
            Notificacao(
                tutor = tutor,
                consulta = consulta,
                tipo = TipoNotificacao.CONSULTA,
                destinatario = tutor.email,
                mensagem = mensagem,
            ),
        )
        return try {
            canal.enviar(notificacao.destinatario, notificacao.mensagem)
            notificacao.status = StatusNotificacao.ENVIADA
            notificacao.enviadoEm = Instant.now()
            notificacao.lote = UUID.randomUUID().toString()
            repository.save(notificacao)
            true
        } catch (ex: Exception) {
            notificacao.status = StatusNotificacao.FALHA
            notificacao.erro = ex.message?.take(300)
            repository.save(notificacao)
            log.warn("Falha ao avisar {}: {}", tutor.email, ex.message)
            false
        }
    }

    @Transactional
    fun gerarAvisos(): Int {
        val eventos = candidatosNovos()
        for (evento in eventos) {
            repository.save(
                Notificacao(
                    tutor = evento.tutor,
                    consulta = evento.consulta,
                    vacinacao = evento.vacinacao,
                    tipo = evento.tipo,
                    destinatario = evento.destinatario,
                    mensagem = evento.texto,
                ),
            )
        }
        return eventos.size
    }

    /**
     * Envia um e-mail por tutor com todos os avisos pendentes dentro.
     * Retorna a quantidade de e-mails enviados.
     */
    @Transactional
    fun processarPendentes(): Int {
        val pendentes = repository.findByStatusOrderByCriadoEm(StatusNotificacao.PENDENTE)
        if (pendentes.isEmpty()) return 0

        var emails = 0
        for ((_, itens) in pendentes.groupBy { it.tutor.id to it.destinatario }) {
            val eventos = itens.map { notificacao ->
                Evento(
                    tutor = notificacao.tutor,
                    destinatario = notificacao.destinatario,
                    tipo = notificacao.tipo,
                    texto = notificacao.mensagem,
                    animalNome = notificacao.consulta?.animal?.nome
                        ?: notificacao.vacinacao?.animal?.nome
                        ?: "",
                    origem = Origem.FILA,
                    notificacao = notificacao,
                )
            }
            val lote = UUID.randomUUID().toString()
            try {
                canal.enviar(itens.first().destinatario, compor(eventos))
                val agora = Instant.now()
                itens.forEach {
                    it.status = StatusNotificacao.ENVIADA
                    it.enviadoEm = agora
                    it.erro = null
                    it.lote = lote
                }
                emails++
            } catch (ex: Exception) {
                itens.forEach {
                    it.status = StatusNotificacao.FALHA
                    it.erro = ex.message?.take(300)
                }
                log.warn(
                    "Falha ao enviar aviso para {}: {}",
                    itens.first().destinatario,
                    ex.message,
                )
            }
            repository.saveAll(itens)
        }

        if (emails > 0) {
            auditoriaService.registrar(
                acao = "NOTIFICACOES_ENVIADAS",
                entidade = "Notificacao",
                detalhes = "$emails e-mails enviados",
            )
        }
        return emails
    }

    @Transactional
    fun processarTudo(): ProcessamentoNotificacoesResposta {
        val geradas = gerarAvisos()
        val enviadas = processarPendentes()
        return ProcessamentoNotificacoesResposta(geradas = geradas, enviadas = enviadas)
    }

    private fun candidatosNovos(): List<Evento> {
        val eventos = mutableListOf<Evento>()
        val agora = LocalDateTime.now()
        val consultas = consultaRepository.listarAgenda(agora, agora.plusHours(24), null)
            .filter { it.status == StatusConsulta.AGENDADA }

        for (consulta in consultas) {
            if (repository.existsByTipoAndConsultaId(TipoNotificacao.CONSULTA, consulta.id!!)) continue
            eventos += Evento(
                tutor = consulta.tutor,
                destinatario = consulta.tutor.email,
                tipo = TipoNotificacao.CONSULTA,
                texto = "Consulta de ${consulta.animal.nome} em " +
                    "${consulta.dataHora.format(formato)} com ${consulta.veterinario.nome}.",
                animalNome = consulta.animal.nome,
                origem = Origem.NOVO,
                consulta = consulta,
            )
        }

        val hoje = LocalDate.now()
        for (vacinacao in vacinacaoRepository.findByProximaDoseBetween(hoje, hoje.plusDays(7))) {
            if (repository.existsByTipoAndVacinacaoId(TipoNotificacao.VACINA, vacinacao.id!!)) continue
            eventos += Evento(
                tutor = vacinacao.animal.tutor,
                destinatario = vacinacao.animal.tutor.email,
                tipo = TipoNotificacao.VACINA,
                texto = "Vacina ${vacinacao.tipoVacina} de ${vacinacao.animal.nome} " +
                    "prevista para ${vacinacao.proximaDose!!.format(formatoData)}.",
                animalNome = vacinacao.animal.nome,
                origem = Origem.NOVO,
                vacinacao = vacinacao,
            )
        }
        return eventos
    }

    private fun eventosDaFila(): List<Evento> =
        repository.findByStatusOrderByCriadoEm(StatusNotificacao.PENDENTE).map { notificacao ->
            Evento(
                tutor = notificacao.tutor,
                destinatario = notificacao.destinatario,
                tipo = notificacao.tipo,
                texto = notificacao.mensagem,
                animalNome = notificacao.consulta?.animal?.nome
                    ?: notificacao.vacinacao?.animal?.nome
                    ?: "",
                origem = Origem.FILA,
                notificacao = notificacao,
            )
        }

    private fun compor(eventos: List<Evento>): String {
        if (eventos.isEmpty()) return ""
        val nomes = eventos.map { it.animalNome }.filter { it.isNotBlank() }.distinct()
        val alvo = when {
            nomes.isEmpty() -> ""
            nomes.size == 1 -> " para ${nomes[0]}"
            nomes.size == 2 -> " para ${nomes[0]} e ${nomes[1]}"
            else -> " para ${nomes.dropLast(1).joinToString(", ")} e ${nomes.last()}"
        }
        return buildString {
            append("Olá, ${eventos.first().tutor.nome}!\n\n")
            append("Lembretes da VetCare$alvo:\n\n")
            eventos.forEach { append("• ${it.texto}\n") }
            append("\nSe precisar remarcar, responda este e-mail.")
        }
    }

    companion object {
        const val ASSUNTO = "VetCare - avisos da clínica"
    }
}
