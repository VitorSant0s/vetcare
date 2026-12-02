package br.ufba.vetcare.domain

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.time.Instant

/**
 * Formas de pagamento aceitas por um veterinário.
 *
 * `metodos` guarda os nomes de [FormaPagamento] separados por vírgula.
 * Os campos PIX só são usados quando PIX está habilitado.
 */
@Entity
@Table(name = "configuracoes_pagamento_veterinario")
class ConfiguracaoPagamentoVeterinario(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    var id: Long? = null,

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "veterinario_id", nullable = false, unique = true)
    var veterinario: Usuario = Usuario(),

    @Column(nullable = false, length = 200)
    var metodos: String = "",

    @Column(name = "pix_chave", length = 120)
    var pixChave: String? = null,

    @Column(name = "pix_nome", length = 100)
    var pixNome: String? = null,

    @Column(name = "pix_cidade", length = 60)
    var pixCidade: String? = null,

    @Column(name = "atualizado_em", nullable = false)
    var atualizadoEm: Instant = Instant.now(),
)
