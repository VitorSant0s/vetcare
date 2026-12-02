package br.ufba.vetcare.domain.repository

import br.ufba.vetcare.domain.ConfiguracaoPagamentoVeterinario
import org.springframework.data.jpa.repository.JpaRepository
import java.util.Optional

interface ConfiguracaoPagamentoVeterinarioRepository :
    JpaRepository<ConfiguracaoPagamentoVeterinario, Long> {
    fun findByVeterinarioId(veterinarioId: Long): Optional<ConfiguracaoPagamentoVeterinario>
}
