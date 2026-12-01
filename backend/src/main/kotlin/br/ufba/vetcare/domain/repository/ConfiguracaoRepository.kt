package br.ufba.vetcare.domain.repository

import br.ufba.vetcare.domain.Configuracao
import org.springframework.data.jpa.repository.JpaRepository

interface ConfiguracaoRepository : JpaRepository<Configuracao, String>
