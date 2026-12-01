package br.ufba.vetcare.domain

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant

/**
 * Parâmetros da clínica ajustáveis pela administração, sem novo deploy.
 */
@Entity
@Table(name = "configuracoes")
class Configuracao(
    @Id
    @Column(length = 60)
    var chave: String = "",

    @Column(nullable = false, length = 200)
    var valor: String = "",

    @Column(name = "atualizado_em", nullable = false)
    var atualizadoEm: Instant = Instant.now(),
)
