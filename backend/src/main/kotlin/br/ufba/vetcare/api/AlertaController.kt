package br.ufba.vetcare.api

import br.ufba.vetcare.api.dto.AlertaResposta
import br.ufba.vetcare.application.AlertaService
import br.ufba.vetcare.infrastructure.security.UsuarioAutenticado
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/alertas")
class AlertaController(private val service: AlertaService) {

    @GetMapping
    fun listar(): List<AlertaResposta> = service.listar()

    @GetMapping("/nao-lidos/contagem")
    fun contar(): Map<String, Long> = mapOf("naoLidos" to service.contarNaoLidos())

    @PostMapping("/{id}/ler")
    fun marcarLido(
        @PathVariable id: Long,
        @AuthenticationPrincipal usuario: UsuarioAutenticado,
    ): AlertaResposta = service.marcarLido(id, usuario)

    @PostMapping("/ler-todos")
    fun marcarTodos(@AuthenticationPrincipal usuario: UsuarioAutenticado): Map<String, Int> =
        mapOf("lidos" to service.marcarTodosLidos(usuario))

    /** Permite à administração disparar a varredura sem esperar o agendador. */
    @PostMapping("/avaliar")
    fun avaliar(): Map<String, Int> = mapOf("criados" to service.avaliarEsperas())
}
