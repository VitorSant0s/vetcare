package br.ufba.vetcare.api

import br.ufba.vetcare.application.DisponibilidadeService
import br.ufba.vetcare.domain.HorarioVeterinario
import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.domain.repository.HorarioVeterinarioRepository
import br.ufba.vetcare.support.IntegrationTestBase
import org.hamcrest.Matchers.containsString
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.temporal.TemporalAdjusters

class HorarioVeterinarioIntegrationTest : IntegrationTestBase() {

    @Autowired
    private lateinit var horarios: HorarioVeterinarioRepository

    @Autowired
    private lateinit var disponibilidade: DisponibilidadeService

    private fun proximaSegunda(): LocalDate =
        LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY))

    private fun corpo(vararg janelas: String): String =
        """{"janelas":[${janelas.joinToString(",")}]}"""

    private fun janela(dia: Int, inicio: String, fim: String): String =
        """{"diaSemana":$dia,"inicio":"$inicio","fim":"$fim","ativo":true}"""

    @Test
    fun `veterinario define a propria disponibilidade e slots respeitam a janela`() {
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val token = login("vet@teste.com")
        val dia = proximaSegunda()

        mockMvc.perform(
            put("/api/veterinarios/${vet.id}/horarios")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(janela(1, "08:00", "12:00"))),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.usaPadrao").value(false))
            .andExpect(jsonPath("$.janelas.length()").value(1))
            .andExpect(jsonPath("$.janelas[0].inicio").value("08:00"))

        val slots = disponibilidade.horariosDoDia(dia, vet.id!!)
        assertTrue(slots.first { it.hora == "11:30" }.disponivel)
        assertFalse(slots.first { it.hora == "12:00" }.disponivel)
        assertTrue(slots.first { it.hora == "08:00" }.disponivel)
    }

    @Test
    fun `sem janelas configuradas usa o horario padrao da clinica`() {
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val token = login("vet@teste.com")

        mockMvc.perform(
            get("/api/veterinarios/${vet.id}/horarios").header("Authorization", bearer(token)),
        )
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.usaPadrao").value(true))
            .andExpect(jsonPath("$.janelas.length()").value(0))

        val slots = disponibilidade.horariosDoDia(proximaSegunda(), vet.id!!)
        assertTrue(slots.first { it.hora == "17:30" }.disponivel)
    }

    @Test
    fun `recepcao nao altera e sobreposicao e rejeitada`() {
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val tokenRecepcao = login("recepcao@teste.com")
        val tokenAdmin = login(criarUsuario("admin@teste.com", Perfil.ADMINISTRADOR).email)

        mockMvc.perform(
            put("/api/veterinarios/${vet.id}/horarios")
                .header("Authorization", bearer(tokenRecepcao))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(janela(1, "08:00", "12:00"))),
        ).andExpect(status().isForbidden)

        mockMvc.perform(
            put("/api/veterinarios/${vet.id}/horarios")
                .header("Authorization", bearer(tokenAdmin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    corpo(
                        janela(1, "08:00", "12:00"),
                        janela(1, "11:00", "13:00"),
                    ),
                ),
        )
            .andExpect(status().isConflict)
            .andExpect(jsonPath("$.mensagem", containsString("sobrepõem")))

        mockMvc.perform(
            put("/api/veterinarios/${vet.id}/horarios")
                .header("Authorization", bearer(tokenAdmin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(janela(1, "08:00", "12:00"), janela(1, "14:00", "18:00"))),
        ).andExpect(status().isOk)
    }

    @Test
    fun `reduzir horario com consulta futura retorna conflito`() {
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        val tutor = criarTutor()
        val animal = criarAnimal(tutor)
        val token = login("vet@teste.com")
        val dia = proximaSegunda()
        horarios.save(
            HorarioVeterinario(
                veterinario = vet,
                diaSemana = 1,
                horaInicio = LocalTime.of(8, 0),
                horaFim = LocalTime.of(18, 0),
            ),
        )
        criarConsulta(animal, tutor, vet, dataHora = dia.atTime(10, 0))

        mockMvc.perform(
            put("/api/veterinarios/${vet.id}/horarios")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(corpo(janela(1, "14:00", "18:00"))),
        )
            .andExpect(status().isConflict)
            .andExpect(jsonPath("$.mensagem", containsString("fora do horário")))
    }

    @Test
    fun `agendamento fora da janela do veterinario e recusado`() {
        val vet = criarUsuario("vet@teste.com", Perfil.VETERINARIO)
        criarUsuario("recepcao@teste.com", Perfil.RECEPCIONISTA)
        val tutor = criarTutor()
        val animal = criarAnimal(tutor)
        val token = login("recepcao@teste.com")
        val dia = proximaSegunda()
        horarios.save(
            HorarioVeterinario(
                veterinario = vet,
                diaSemana = 1,
                horaInicio = LocalTime.of(8, 0),
                horaFim = LocalTime.of(12, 0),
            ),
        )

        mockMvc.perform(
            post("/api/consultas")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """{"animalId":${animal.id},"tutorId":${tutor.id},"veterinarioId":${vet.id},"dataHora":"${dia.atTime(13, 0)}"}""",
                ),
        )
            .andExpect(status().isConflict)
            .andExpect(jsonPath("$.mensagem", containsString("fora da disponibilidade")))
    }
}
