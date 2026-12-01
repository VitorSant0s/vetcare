package br.ufba.vetcare.domain

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.time.Instant

enum class TipoAlerta {
    ESPERA,
}

/**
 * Aviso interno para a equipe (não vai para o tutor). Nasce quando uma consulta
 * passa do tempo limite configurado em uma etapa de espera.
 */
@Entity
@Table(name = "alertas")
class Alerta(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    var id: Long? = null,

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "consulta_id", nullable = false)
    var consulta: Consulta = Consulta(),

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var tipo: TipoAlerta = TipoAlerta.ESPERA,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var etapa: EtapaTriagem = EtapaTriagem.AGUARDANDO,

    @Column(nullable = false, length = 300)
    var mensagem: String = "",

    @Column(name = "criado_em", nullable = false)
    var criadoEm: Instant = Instant.now(),

    @Column(name = "lido_em")
    var lidoEm: Instant? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lido_por")
    var lidoPor: Usuario? = null,
)
