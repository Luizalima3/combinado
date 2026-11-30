package br.edu.ifpb.combinado;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

/**
 * Smoke test de contexto sem exigir PostgreSQL local (bug do relatório de homologação):
 * roda com H2 em memória em modo compatível, Flyway desativado pois o schema é gerado
 * pelo Hibernate em ddl-auto=update no ambiente de teste.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:smoke;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=update",
        "spring.flyway.enabled=false",
        "spring.jpa.show-sql=false"
})
@TestPropertySource(properties = "jwt.secret=segredo-de-testes-smoke-combinado-com-pelo-menos-32-bytes")
class CombinadoApplicationTests {

	@Test
	void contextLoads() {
	}

}
