package br.ufba.vetcare.application

import br.ufba.vetcare.api.dto.PixCobrancaResposta
import br.ufba.vetcare.application.exception.RecursoNaoEncontradoException
import br.ufba.vetcare.application.exception.RegraNegocioException
import br.ufba.vetcare.domain.StatusConsulta
import br.ufba.vetcare.domain.repository.ConsultaRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.text.Normalizer

/**
 * Geração do payload PIX estático (BR Code/EMV) para cobrança no caixa.
 *
 * O QR é apenas um meio de cobrança; a baixa continua sendo registrada
 * manualmente pela recepção no fluxo de pagamentos.
 */
@Service
class PixService(
    private val consultaRepository: ConsultaRepository,
    private val configuracaoPagamentoService: ConfiguracaoPagamentoService,
    private val auditoriaService: AuditoriaService,
) {

    @Transactional(readOnly = true)
    fun cobranca(consultaId: Long, valor: BigDecimal): PixCobrancaResposta {
        if (valor <= BigDecimal.ZERO) {
            throw RegraNegocioException("O valor do PIX deve ser maior que zero.")
        }
        val consulta = consultaRepository.findById(consultaId)
            .orElseThrow { RecursoNaoEncontradoException("Consulta não encontrada.") }
        if (consulta.status == StatusConsulta.CANCELADA) {
            throw RegraNegocioException("Não é possível cobrar uma consulta cancelada.")
        }
        val veterinario = consulta.veterinario
        val config = configuracaoPagamentoService.exigirPix(veterinario.id!!)

        val nome = textoEmv(config.pixNome ?: veterinario.nome, 25)
            .ifBlank { textoEmv(veterinario.nome, 25) }
        val cidade = textoEmv(config.pixCidade ?: "SALVADOR", 15).ifBlank { "SALVADOR" }
        val chave = config.pixChave!!.trim()
        val valorFormatado = valor.setScale(2, RoundingMode.HALF_UP).toPlainString()
        val txid = "VETCARE${consulta.id}".take(25)
        val payload = gerarPayload(chave, valorFormatado, nome, cidade, txid)
        auditoriaService.registrar(
            acao = "PIX_COBRANCA_GERADA",
            entidade = "Consulta",
            entidadeId = consulta.id,
            detalhes = "R$ $valorFormatado · ${veterinario.nome} · txid $txid",
        )

        return PixCobrancaResposta(
            consultaId = consulta.id ?: consultaId,
            veterinarioId = veterinario.id!!,
            veterinarioNome = veterinario.nome,
            valor = valor.setScale(2, RoundingMode.HALF_UP),
            chave = chave,
            nome = nome,
            cidade = cidade,
            txid = txid,
            payload = payload,
        )
    }

    private fun gerarPayload(
        chave: String,
        valor: String,
        nome: String,
        cidade: String,
        txid: String,
    ): String {
        val conta =
            campo("00", "br.gov.bcb.pix") +
                campo("01", chave)
        val adicional = campo("05", txid)
        val semCrc = campo("00", "01") +
            campo("26", conta) +
            campo("52", "0000") +
            campo("53", "986") +
            campo("54", valor) +
            campo("58", "BR") +
            campo("59", nome) +
            campo("60", cidade) +
            campo("62", adicional) +
            "6304"
        return semCrc + crc16(semCrc)
    }

    private fun campo(id: String, valor: String): String =
        id + valor.length.toString().padStart(2, '0') + valor

    private fun crc16(payload: String): String {
        var crc = 0xFFFF
        for (byte in payload.toByteArray(Charsets.UTF_8)) {
            crc = crc xor (byte.toInt() and 0xFF)
            repeat(8) {
                crc = if (crc and 1 != 0) (crc shr 1) xor 0x8408 else crc shr 1
            }
        }
        return (crc and 0xFFFF).toString(16).uppercase().padStart(4, '0')
    }

    /** Mantém apenas ASCII maiúsculo, números e espaços, respeitando o limite EMV. */
    private fun textoEmv(valor: String, limite: Int): String {
        val semAcento = Normalizer.normalize(valor, Normalizer.Form.NFD)
            .replace(Regex("\\p{M}+"), "")
        return semAcento.uppercase()
            .replace(Regex("[^A-Z0-9 ]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
            .take(limite)
    }
}
