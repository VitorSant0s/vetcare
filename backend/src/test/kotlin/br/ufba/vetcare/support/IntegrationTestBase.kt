package br.ufba.vetcare.support

import br.ufba.vetcare.domain.Animal
import br.ufba.vetcare.domain.Consulta
import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.domain.StatusConsulta
import br.ufba.vetcare.domain.Tutor
import br.ufba.vetcare.domain.Usuario
import br.ufba.vetcare.domain.repository.AnimalRepository
import br.ufba.vetcare.domain.repository.ConsultaRepository
import br.ufba.vetcare.domain.repository.TutorRepository
import br.ufba.vetcare.domain.repository.UsuarioRepository
import com.jayway.jsonpath.JsonPath
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.context.annotation.Import
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.http.MediaType
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDate

@SpringBootTest
@AutoConfigureMockMvc
@Import(CanalNotificacaoTestConfig::class)
@ActiveProfiles("test")
@Transactional
abstract class IntegrationTestBase {

    @Autowired
    protected lateinit var mockMvc: MockMvc

    @Autowired
    protected lateinit var usuarios: UsuarioRepository

    @Autowired
    protected lateinit var tutores: TutorRepository

    @Autowired
    protected lateinit var animais: AnimalRepository

    @Autowired
    protected lateinit var consultas: ConsultaRepository

    @Autowired
    protected lateinit var passwordEncoder: PasswordEncoder

    @Autowired
    protected lateinit var cacheManager: org.springframework.cache.CacheManager

    @Autowired
    protected lateinit var auditorias: br.ufba.vetcare.domain.repository.AuditoriaRepository

    protected fun criarUsuario(
        email: String,
        perfil: Perfil,
        senha: String = "Senha@123",
        nome: String = "Usuário Teste",
        ativo: Boolean = true,
    ): Usuario = usuarios.save(
        Usuario(
            nome = nome,
            email = email,
            senha = passwordEncoder.encode(senha)!!,
            perfil = perfil,
            ativo = ativo,
        ),
    )

    protected fun criarTutor(
        nome: String = "Tutor Teste",
        cpf: String = "11144477735",
        email: String = "tutor@teste.com",
    ): Tutor = tutores.save(
        Tutor(
            nome = nome,
            cpf = cpf,
            email = email,
            telefone = "(71) 99999-0000",
            endereco = "Rua Teste, 1",
        ),
    )

    protected fun criarAnimal(tutor: Tutor, nome: String = "Rex"): Animal = animais.save(
        Animal(
            nome = nome,
            especie = "Cão",
            raca = "Vira-lata",
            sexo = "Macho",
            dataNascimento = LocalDate.of(2021, 1, 1),
            tutor = tutor,
        ),
    )

    protected fun criarConsulta(
        animal: Animal,
        tutor: Tutor,
        veterinario: Usuario,
        dataHora: java.time.LocalDateTime = java.time.LocalDateTime.now().minusHours(1),
        status: StatusConsulta = StatusConsulta.AGENDADA,
    ): Consulta = consultas.save(
        Consulta(
            animal = animal,
            tutor = tutor,
            veterinario = veterinario,
            dataHora = dataHora,
            horarioAtivo = if (status == StatusConsulta.CANCELADA) null else dataHora,
            status = status,
        ),
    )

    protected fun definirSenhaTutor(tutor: Tutor, senha: String = "Cliente@123"): Tutor {
        tutor.senha = passwordEncoder.encode(senha)!!
        tutor.primeiroAcesso = false
        return tutores.save(tutor)
    }

    protected fun loginCliente(cpf: String, senha: String = "Cliente@123"): String {
        val resposta = mockMvc.perform(
            post("/api/cliente/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"cpf":"$cpf","senha":"$senha"}"""),
        ).andExpect(status().isOk).andReturn().response.contentAsString
        return JsonPath.read(resposta, "$.token")
    }

    protected fun login(email: String, senha: String = "Senha@123"): String {
        val resposta = mockMvc.perform(
            post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""{"email":"$email","senha":"$senha"}"""),
        ).andExpect(status().isOk).andReturn().response.contentAsString
        return JsonPath.read(resposta, "$.token")
    }

    protected fun bearer(token: String): String = "Bearer $token"
}
