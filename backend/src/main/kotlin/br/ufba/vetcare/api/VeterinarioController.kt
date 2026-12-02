package br.ufba.vetcare.api

import br.ufba.vetcare.api.dto.VeterinarioRequest
import br.ufba.vetcare.api.dto.VeterinarioResposta
import br.ufba.vetcare.api.dto.HorariosVeterinarioRequest
import br.ufba.vetcare.api.dto.HorariosVeterinarioResposta
import br.ufba.vetcare.api.dto.ConfiguracaoPagamentoRequest
import br.ufba.vetcare.api.dto.ConfiguracaoPagamentoResposta
import br.ufba.vetcare.application.ConfiguracaoPagamentoService
import br.ufba.vetcare.application.HorarioVeterinarioService
import br.ufba.vetcare.application.VeterinarioService
import br.ufba.vetcare.domain.Perfil
import br.ufba.vetcare.infrastructure.security.UsuarioAutenticado
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/veterinarios")
class VeterinarioController(
    private val service: VeterinarioService,
    private val clinicaService: br.ufba.vetcare.application.VeterinarioClinicaService,
    private val horarioService: HorarioVeterinarioService,
    private val pagamentoService: ConfiguracaoPagamentoService,
) {

    @GetMapping
    fun listar(
        @RequestParam(defaultValue = "false") incluirInativos: Boolean,
        @AuthenticationPrincipal usuario: UsuarioAutenticado,
    ): List<VeterinarioResposta> =
        service.listar(incluirInativos && usuario.perfil == Perfil.ADMINISTRADOR)

    @GetMapping("/me/pacientes")
    fun meusPacientes(@AuthenticationPrincipal usuario: UsuarioAutenticado): List<br.ufba.vetcare.api.dto.PacienteClinicoResposta> =
        clinicaService.meusPacientes(usuario.id)

    @GetMapping("/me/atendimentos")
    fun meusAtendimentos(@AuthenticationPrincipal usuario: UsuarioAutenticado): List<br.ufba.vetcare.api.dto.AtendimentoResposta> =
        clinicaService.meusAtendimentos(usuario.id)

    @GetMapping("/{id}")
    fun buscar(@PathVariable id: Long): VeterinarioResposta = service.buscar(id)

    @GetMapping("/{id}/horarios")
    fun horarios(
        @PathVariable id: Long,
        @AuthenticationPrincipal usuario: UsuarioAutenticado,
    ): HorariosVeterinarioResposta = horarioService.listar(id, usuario)

    @PutMapping("/{id}/horarios")
    fun salvarHorarios(
        @PathVariable id: Long,
        @RequestBody request: HorariosVeterinarioRequest,
        @AuthenticationPrincipal usuario: UsuarioAutenticado,
    ): HorariosVeterinarioResposta = horarioService.salvar(id, request, usuario)

    @GetMapping("/{id}/pagamento")
    fun pagamento(
        @PathVariable id: Long,
        @AuthenticationPrincipal usuario: UsuarioAutenticado,
    ): ConfiguracaoPagamentoResposta = pagamentoService.buscar(id, usuario)

    @PutMapping("/{id}/pagamento")
    fun salvarPagamento(
        @PathVariable id: Long,
        @RequestBody request: ConfiguracaoPagamentoRequest,
        @AuthenticationPrincipal usuario: UsuarioAutenticado,
    ): ConfiguracaoPagamentoResposta = pagamentoService.salvar(id, request, usuario)

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun criar(@Valid @RequestBody request: VeterinarioRequest): VeterinarioResposta = service.criar(request)

    @PutMapping("/{id}")
    fun atualizar(@PathVariable id: Long, @Valid @RequestBody request: VeterinarioRequest): VeterinarioResposta =
        service.atualizar(id, request)

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun excluir(@PathVariable id: Long) = service.excluir(id)
}
