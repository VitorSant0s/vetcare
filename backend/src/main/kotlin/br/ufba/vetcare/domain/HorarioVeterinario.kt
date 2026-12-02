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
import java.time.LocalTime

/**
 * Janela semanal de atendimento do veterinário.
 *
 * Vários intervalos por dia são permitidos (manhã/tarde). Quando o veterinário
 * não possui nenhuma janela, a disponibilidade usa o horário padrão da clínica.
 */
@Entity
@Table(name = "horarios_veterinario")
class HorarioVeterinario(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    var id: Long? = null,

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "veterinario_id", nullable = false)
    var veterinario: Usuario = Usuario(),

    /** 1 = segunda, 7 = domingo (ISO-8601). */
    @Column(name = "dia_semana", nullable = false)
    var diaSemana: Int = 1,

    @Column(name = "hora_inicio", nullable = false)
    var horaInicio: LocalTime = LocalTime.of(8, 0),

    @Column(name = "hora_fim", nullable = false)
    var horaFim: LocalTime = LocalTime.of(18, 0),

    @Column(nullable = false)
    var ativo: Boolean = true,

    @Column(name = "criado_em", nullable = false)
    var criadoEm: Instant = Instant.now(),

    @Column(name = "atualizado_em", nullable = false)
    var atualizadoEm: Instant = Instant.now(),
)
