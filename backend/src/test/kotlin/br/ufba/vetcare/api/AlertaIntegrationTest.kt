package br.ufba.vetcare.api

import br.ufba.vetcare.domain.Animal
import br.ufba.vetcare.domain.Consulta
import br.ufba.vetcare.domain.EtapaTriagem
import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.domain.Tutor
import br.ufba.vetcare.domain.Usuario
import br.ufba.vetcare.support.IntegrationTestBase
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.time.Instant
import java.time.LocalDateTime

class AlertaIntegrationTest : IntegrationTestBase() {

    private fun consultaEmEspera(
        vet: Usuario,
        tutor: Tutor,
        animal: Animal,
        minutosDeEspera: Long,
        deslocamentoHoras: Long,
    ): Consulta {
        val hora = LocalDateTime.now().minusHours(deslocamentoHoras)
        return consultas.save(
            Consulta(
                animal = animal,
                tutor = tutor,
                veterinario = vet,
                dataHora = hora,
                horarioAtivo = hora,
                etapa = EtapaTriagem.AGUARDANDO,
                etapaEm = Instant.now().minusSeconds(minutosDeEspera * 60),
            ),
        )
    }

    private fun definirLimite(token: String, minutos: Int) = mockMvc.perform(
        put("/api/configuracoes/alerta-espera")
            .header("Authorization", bearer(token))
            .contentType(MediaType.APPLICATION_JSON)
            .content("""{"minutos":$minutos}"""),
    )

    private fun avaliar(token: String) = mockMvc.perform(
        post("/api/alertas/avaliar").header("Authorization", bearer(token)),
    )

    @Test
    fun `alerta e criado quando a espera passa do limite`() {
        criarUsuario("admin@teste.com", Perfil.ADMINISTRADOR)
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val tutor = criarTutor()
        val animal = criarAnimal(tutor)
        val admin = login("admin@teste.com")
        val recepcao = login("recepcao@teste.com")

        definirLimite(admin, 15)
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.minutos").value(15))

        consultaEmEspera(vet, tutor, animal, minutosDeEspera = 30, deslocamentoHoras = 1)

        avaliar(admin)
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.criados").value(1))

        mockMvc.perform(get("/api/alertas").header("Authorization", bearer(recepcao)))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].animalNome").value(animal.nome))
            .andExpect(jsonPath("$[0].etapa").value("AGUARDANDO"))
            .andExpect(jsonPath("$[0].lido").value(false))
            .andExpect(jsonPath("$[0].mensagem").value(org.hamcrest.Matchers.containsString("30 minutos")))

        mockMvc.perform(get("/api/alertas/nao-lidos/contagem").header("Authorization", bearer(recepcao)))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.naoLidos").value(1))
    }

    @Test
    fun `espera abaixo do limite nao gera alerta`() {
        criarUsuario("admin@teste.com", Perfil.ADMINISTRADOR)
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val tutor = criarTutor()
        val animal = criarAnimal(tutor)
        val admin = login("admin@teste.com")

        definirLimite(admin, 20).andExpect(status().isOk)
        consultaEmEspera(vet, tutor, animal, minutosDeEspera = 10, deslocamentoHoras = 2)

        avaliar(admin).andExpect(jsonPath("$.criados").value(0))
    }

    @Test
    fun `avaliar duas vezes nao duplica o alerta`() {
        criarUsuario("admin@teste.com", Perfil.ADMINISTRADOR)
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val tutor = criarTutor()
        val animal = criarAnimal(tutor)
        val admin = login("admin@teste.com")

        definirLimite(admin, 5).andExpect(status().isOk)
        consultaEmEspera(vet, tutor, animal, minutosDeEspera = 25, deslocamentoHoras = 3)

        avaliar(admin).andExpect(jsonPath("$.criados").value(1))
        avaliar(admin).andExpect(jsonPath("$.criados").value(0))

        mockMvc.perform(get("/api/alertas").header("Authorization", bearer(admin)))
            .andExpect(jsonPath("$.length()").value(1))
    }

    @Test
    fun `marcar como lido zera o contador`() {
        criarUsuario("admin@teste.com", Perfil.ADMINISTRADOR)
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val tutor = criarTutor()
        val animal = criarAnimal(tutor)
        val admin = login("admin@teste.com")
        val recepcao = login("recepcao@teste.com")

        definirLimite(admin, 10).andExpect(status().isOk)
        consultaEmEspera(vet, tutor, animal, minutosDeEspera = 40, deslocamentoHoras = 4)
        avaliar(admin).andExpect(jsonPath("$.criados").value(1))

        val lista = mockMvc.perform(get("/api/alertas").header("Authorization", bearer(recepcao)))
            .andReturn().response.contentAsString
        val id = com.jayway.jsonpath.JsonPath.read<Int>(lista, "$[0].id")

        mockMvc.perform(post("/api/alertas/$id/ler").header("Authorization", bearer(recepcao)))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.lido").value(true))

        mockMvc.perform(get("/api/alertas/nao-lidos/contagem").header("Authorization", bearer(recepcao)))
            .andExpect(jsonPath("$.naoLidos").value(0))
    }

    @Test
    fun `somente administrador altera o limite`() {
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        criarUsuario("admin@teste.com", Perfil.ADMINISTRADOR)
        val recepcao = login("recepcao@teste.com")
        val admin = login("admin@teste.com")

        definirLimite(recepcao, 30).andExpect(status().isForbidden)

        definirLimite(admin, 0).andExpect(status().isBadRequest)
        definirLimite(admin, 500).andExpect(status().isBadRequest)
        definirLimite(admin, 45).andExpect(status().isOk).andExpect(jsonPath("$.minutos").value(45))
    }

    @Test
    fun `recepcao nao dispara a varredura manual`() {
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val recepcao = login("recepcao@teste.com")
        avaliar(recepcao).andExpect(status().isForbidden)
    }
}
