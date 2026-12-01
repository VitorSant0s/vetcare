package br.ufba.vetcare.application

import br.ufba.vetcare.application.exception.TooManyRequestsException
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.mock.web.MockHttpServletRequest
import org.springframework.web.context.request.RequestContextHolder
import org.springframework.web.context.request.ServletRequestAttributes

class LoginRateLimiterTest {

    private fun definirCliente(xForwardedFor: String) {
        val request = MockHttpServletRequest()
        request.remoteAddr = "172.18.0.5"
        request.addHeader("X-Forwarded-For", xForwardedFor)
        RequestContextHolder.setRequestAttributes(ServletRequestAttributes(request))
    }

    @Test
    fun `bloqueia apos o limite e libera ao limpar`() {
        val limiter = LoginRateLimiter(habilitado = true, maxTentativas = 3, janelaMinutos = 15)

        assertFalse(limiter.registrarFalha("admin@teste.com"))
        assertFalse(limiter.registrarFalha("admin@teste.com"))
        assertTrue(limiter.registrarFalha("admin@teste.com"))

        assertThrows(TooManyRequestsException::class.java) {
            limiter.verificar("admin@teste.com")
        }

        limiter.limpar("admin@teste.com")
        limiter.verificar("admin@teste.com")
    }

    @Test
    fun `usa o ip real do cliente e nao o ip do proxy`() {
        val limiter = LoginRateLimiter(habilitado = true, maxTentativas = 2, janelaMinutos = 15)
        try {
            definirCliente("203.0.113.10, 172.18.0.5")
            assertFalse(limiter.registrarFalha("paciente@teste.com"))
            assertTrue(limiter.registrarFalha("paciente@teste.com"))
            assertThrows(TooManyRequestsException::class.java) {
                limiter.verificar("paciente@teste.com")
            }

            // Outro cliente atrás do mesmo proxy não herda o bloqueio.
            definirCliente("198.51.100.20, 172.18.0.5")
            limiter.verificar("paciente@teste.com")
        } finally {
            RequestContextHolder.resetRequestAttributes()
        }
    }

    @Test
    fun `desabilitado nao bloqueia`() {
        val limiter = LoginRateLimiter(habilitado = false, maxTentativas = 1, janelaMinutos = 15)
        repeat(5) { limiter.registrarFalha("x") }
        limiter.verificar("x")
    }
}
