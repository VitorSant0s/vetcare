package br.ufba.vetcare.api

import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.support.IntegrationTestBase
import org.hamcrest.Matchers.containsString
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.time.LocalDate

class PagamentoVeterinarioIntegrationTest : IntegrationTestBase() {

    private fun config(metodos: String, chave: String? = null): String =
        """{"metodos":[$metodos],"pixChave":${
            if (chave == null) "null" else "\"$chave\""
        },"pixNome":"Dra. Camila","pixCidade":"Salvador"}"""

    @Test
    fun `veterinario sem configuracao mantem metodos e sem pix`() {
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val token = login("vet@teste.com")

        mockMvc.perform(
            get("/api/veterinarios/${vet.id}/pagamento").header("Authorization", bearer(token)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.configurado").value(false))
            .andExpect(jsonPath("$.pixAtivo").value(false))
            .andExpect(jsonPath("$.metodos.length()").value(5))
    }

    @Test
    fun `veterinario configura pix e recepcao gera cobranca`() {
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val tokenVet = login("vet@teste.com")
        val tokenRecepcao = login("recepcao@teste.com")
        val tutor = criarTutor()
        val animal = criarAnimal(tutor)
        val consulta = criarConsulta(
            animal,
            tutor,
            vet,
            dataHora = LocalDate.now().plusDays(2).atTime(10, 0),
        )

        mockMvc.perform(
            put("/api/veterinarios/${vet.id}/pagamento")
                .header("Authorization", bearer(tokenVet))
                .contentType(MediaType.APPLICATION_JSON)
                .content(config("\"PIX\",\"DINHEIRO\"", "camila@teste.com")),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.configurado").value(true))
            .andExpect(jsonPath("$.pixAtivo").value(true))
            .andExpect(jsonPath("$.metodos.length()").value(2))

        mockMvc.perform(
            get("/api/pagamentos/pix")
                .param("consultaId", consulta.id.toString())
                .param("valor", "180.00")
                .header("Authorization", bearer(tokenRecepcao)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.valor").value(180.00))
            .andExpect(jsonPath("$.chave").value("camila@teste.com"))
            .andExpect(jsonPath("$.payload", containsString("br.gov.bcb.pix")))
            .andExpect(jsonPath("$.payload", containsString("180.00")))

        assertTrue(auditorias.findAll().any { it.acao == "PIX_COBRANCA_GERADA" })
    }

    @Test
    fun `pix sem chave e recusado e recepcao nao altera configuracao`() {
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val tokenVet = login("vet@teste.com")
        val tokenRecepcao = login("recepcao@teste.com")

        mockMvc.perform(
            get("/api/veterinarios/${vet.id}/pagamento")
                .header("Authorization", bearer(tokenRecepcao)),
        ).andExpect(status().isOk)

        mockMvc.perform(
            put("/api/veterinarios/${vet.id}/pagamento")
                .header("Authorization", bearer(tokenRecepcao))
                .contentType(MediaType.APPLICATION_JSON)
                .content(config("\"PIX\"", "chave@teste.com")),
        ).andExpect(status().isForbidden)

        mockMvc.perform(
            put("/api/veterinarios/${vet.id}/pagamento")
                .header("Authorization", bearer(tokenVet))
                .contentType(MediaType.APPLICATION_JSON)
                .content(config("\"PIX\"", null)),
        )
            .andExpect(status().isBadRequest)
            .andExpect(jsonPath("$.mensagem", containsString("chave PIX")))
    }

    @Test
    fun `cobranca pix e recusada quando veterinario nao aceita pix`() {
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val tokenVet = login("vet@teste.com")
        val tokenRecepcao = login("recepcao@teste.com")
        val tutor = criarTutor()
        val animal = criarAnimal(tutor)
        val consulta = criarConsulta(
            animal,
            tutor,
            vet,
            dataHora = LocalDate.now().plusDays(2).atTime(10, 0),
        )

        mockMvc.perform(
            put("/api/veterinarios/${vet.id}/pagamento")
                .header("Authorization", bearer(tokenVet))
                .contentType(MediaType.APPLICATION_JSON)
                .content(config("\"DINHEIRO\"")),
        ).andExpect(status().isOk)

        mockMvc.perform(
            get("/api/pagamentos/pix")
                .param("consultaId", consulta.id.toString())
                .param("valor", "100.00")
                .header("Authorization", bearer(tokenRecepcao)),
        )
            .andExpect(status().isBadRequest)
            .andExpect(jsonPath("$.mensagem", containsString("não aceita PIX")))
    }
}
