package br.ufba.vetcare.api

import br.ufba.vetcare.api.dto.AlertaEsperaRequest
import br.ufba.vetcare.api.dto.AlertaEsperaResposta
import br.ufba.vetcare.application.ConfiguracaoService
import jakarta.validation.Valid
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/configuracoes")
class ConfiguracaoController(private val service: ConfiguracaoService) {

    @GetMapping("/alerta-espera")
    fun obterAlertaEspera(): AlertaEsperaResposta =
        AlertaEsperaResposta(service.alertaEsperaMinutos())

    @PutMapping("/alerta-espera")
    fun definirAlertaEspera(@Valid @RequestBody request: AlertaEsperaRequest): AlertaEsperaResposta =
        AlertaEsperaResposta(service.definirAlertaEspera(request.minutos))
}
