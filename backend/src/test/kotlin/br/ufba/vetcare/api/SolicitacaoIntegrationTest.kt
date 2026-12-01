package br.ufba.vetcare.api

import br.ufba.vetcare.domain.Perfil
import org.hamcrest.Matchers.containsString
import br.ufba.vetcare.support.IntegrationTestBase
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.time.LocalDate
import java.time.LocalDateTime

class SolicitacaoIntegrationTest : IntegrationTestBase() {

    private fun corpo(animalId: Long, data: LocalDateTime, veterinarioId: Long): String =
        """{"animalId":$animalId,"veterinarioId":$veterinarioId,"dataPreferida":"$data","motivo":"Consulta de rotina"}"""

    @Test
    fun `cliente solicita e recepcao aprova gerando consulta`() {
        val tutor = definirSenhaTutor(criarTutor(cpf = "12345678909"))
        val animal = criarAnimal(tutor)
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val tokenCliente = loginCliente("12345678909")
        val tokenRecepcao = login("recepcao@teste.com")
        val data = LocalDateTime.now().plusDays(2).withHour(10).withMinute(0).withSecond(0).withNano(0)

        val criada = mockMvc.perform(
            post("/api/cliente/solicitacoes")
                .header("Authorization", bearer(tokenCliente))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(animal.id!!, data, vet.id!!)),
        )
            .andExpect(status().isCreated)
            .andExpect(jsonPath("$.status").value("PENDENTE"))
            .andExpect(jsonPath("$.animalNome").value("Rex"))
            .andReturn().response.contentAsString
        val id = com.jayway.jsonpath.JsonPath.read<Int>(criada, "$.id")

        mockMvc.perform(
            get("/api/solicitacoes").param("status", "PENDENTE")
                .header("Authorization", bearer(tokenRecepcao)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.length()").value(1))

        mockMvc.perform(
            post("/api/solicitacoes/$id/aprovar")
                .header("Authorization", bearer(tokenRecepcao))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"veterinarioId":${vet.id},"dataHora":"$data","observacao":"Confirmado"}"""),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.status").value("APROVADA"))
            .andExpect(jsonPath("$.consultaId").isNumber)

        mockMvc.perform(
            get("/api/consultas")
                .param("inicio", data.toLocalDate().toString())
                .param("fim", data.toLocalDate().toString())
                .header("Authorization", bearer(tokenRecepcao)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].animalNome").value("Rex"))

        mockMvc.perform(
            get("/api/notificacoes").header("Authorization", bearer(tokenRecepcao)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].status").value("ENVIADA"))
            .andExpect(jsonPath("$[0].mensagem").value(containsString("confirmado para")))

        mockMvc.perform(
            get("/api/cliente/solicitacoes").header("Authorization", bearer(tokenCliente)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].status").value("APROVADA"))
    }

    @Test
    fun `recepcao recusa solicitacao com motivo`() {
        val tutor = definirSenhaTutor(criarTutor(cpf = "12345678909"))
        val animal = criarAnimal(tutor)
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val tokenCliente = loginCliente("12345678909")
        val tokenRecepcao = login("recepcao@teste.com")
        val data = LocalDateTime.now().plusDays(2).withHour(11).withMinute(0).withSecond(0).withNano(0)

        val criada = mockMvc.perform(
            post("/api/cliente/solicitacoes")
                .header("Authorization", bearer(tokenCliente))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(animal.id!!, data, vet.id!!)),
        ).andExpect(status().isCreated).andReturn().response.contentAsString
        val id = com.jayway.jsonpath.JsonPath.read<Int>(criada, "$.id")

        mockMvc.perform(
            post("/api/solicitacoes/$id/recusar")
                .header("Authorization", bearer(tokenRecepcao))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"motivo":"Horário indisponível"}"""),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.status").value("RECUSADA"))
            .andExpect(jsonPath("$.observacaoResposta").value("Horário indisponível"))
    }

    @Test
    fun `cliente nao solicita para pet de outro tutor`() {
        definirSenhaTutor(criarTutor("Tutor A", "12345678909"))
        val tutorB = criarTutor("Tutor B", "98765432100")
        val petB = criarAnimal(tutorB, "Bolt")
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val token = loginCliente("12345678909")

        mockMvc.perform(
            post("/api/cliente/solicitacoes")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(petB.id!!, LocalDateTime.now().plusDays(1), vet.id!!)),
        ).andExpect(status().isBadRequest)
    }

    @Test
    fun `veterinario nao aprova solicitacao`() {
        criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val token = login("vet@teste.com")

        mockMvc.perform(
            post("/api/solicitacoes/1/aprovar")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"veterinarioId":1,"dataHora":"2030-01-01T10:00:00"}"""),
        ).andExpect(status().isForbidden)
    }

    @Test
    fun `horarios do portal respeitam consultas e pedidos pendentes`() {
        val tutor = definirSenhaTutor(criarTutor(cpf = "12345678909"))
        val animal = criarAnimal(tutor)
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val token = loginCliente("12345678909")
        val dia = LocalDate.now().plusDays(3)

        // consulta marcada às 09:00; capacidade do dia = 1 veterinário
        criarConsulta(animal, tutor, vet, dataHora = dia.atTime(9, 0))

        val corpoHorarios = mockMvc.perform(
            get("/api/cliente/horarios")
                .param("data", dia.toString())
                .header("Authorization", bearer(token)),
        )
            .andExpect(status().isOk)
            .andReturn().response.contentAsString

        val as09 = com.jayway.jsonpath.JsonPath.read<List<Boolean>>(
            corpoHorarios,
            "$[?(@.hora == '09:00')].disponivel",
        )
        val as0930 = com.jayway.jsonpath.JsonPath.read<List<Boolean>>(
            corpoHorarios,
            "$[?(@.hora == '09:30')].disponivel",
        )
        org.junit.jupiter.api.Assertions.assertEquals(listOf(false), as09)
        org.junit.jupiter.api.Assertions.assertEquals(listOf(true), as0930)

        // horário ocupado é recusado
        mockMvc.perform(
            post("/api/cliente/solicitacoes")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(animal.id!!, dia.atTime(9, 0), vet.id!!)),
        ).andExpect(status().isConflict)

        // horário livre é aceito e passa a reservar a vaga
        mockMvc.perform(
            post("/api/cliente/solicitacoes")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(animal.id!!, dia.atTime(9, 30), vet.id!!)),
        ).andExpect(status().isCreated)

        mockMvc.perform(
            post("/api/cliente/solicitacoes")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(animal.id!!, dia.atTime(9, 30), vet.id!!)),
        ).andExpect(status().isConflict)
    }

    @Test
    fun `disponibilidade e calculada por veterinario`() {
        val tutor = definirSenhaTutor(criarTutor(cpf = "12345678909"))
        val animal = criarAnimal(tutor)
        val vetA = criarUsuario("veta@teste.com", Perfil.VETERINARIO)
        val vetB = criarUsuario("vetb@teste.com", Perfil.VETERINARIO)
        val token = loginCliente("12345678909")
        val dia = LocalDate.now().plusDays(4)
        criarConsulta(animal, tutor, vetA, dataHora = dia.atTime(10, 0))

        val horariosA = mockMvc.perform(
            get("/api/cliente/horarios")
                .param("data", dia.toString())
                .param("veterinarioId", vetA.id.toString())
                .header("Authorization", bearer(token)),
        ).andExpect(status().isOk).andReturn().response.contentAsString

        val horariosB = mockMvc.perform(
            get("/api/cliente/horarios")
                .param("data", dia.toString())
                .param("veterinarioId", vetB.id.toString())
                .header("Authorization", bearer(token)),
        ).andExpect(status().isOk).andReturn().response.contentAsString

        org.junit.jupiter.api.Assertions.assertEquals(
            listOf(false),
            com.jayway.jsonpath.JsonPath.read<List<Boolean>>(horariosA, "$[?(@.hora == '10:00')].disponivel"),
        )
        org.junit.jupiter.api.Assertions.assertEquals(
            listOf(true),
            com.jayway.jsonpath.JsonPath.read<List<Boolean>>(horariosB, "$[?(@.hora == '10:00')].disponivel"),
        )
    }
}
