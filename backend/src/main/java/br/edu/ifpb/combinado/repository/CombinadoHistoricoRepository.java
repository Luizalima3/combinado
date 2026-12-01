package br.edu.ifpb.combinado.repository;

import br.edu.ifpb.combinado.model.CombinadoHistorico;
import br.edu.ifpb.combinado.model.enums.AcaoCombinadoHistorico;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.domain.Sort;
import java.time.Instant;
import java.util.List;

public interface CombinadoHistoricoRepository extends JpaRepository<CombinadoHistorico, Long>, JpaSpecificationExecutor<CombinadoHistorico> {
    @EntityGraph(attributePaths = "autor")
    List<CombinadoHistorico> findByCombinadoIdOrderByOcorridoEmAscIdAsc(Long combinadoId);

    @Override
    @EntityGraph(attributePaths = "autor")
    List<CombinadoHistorico> findAll(Specification<CombinadoHistorico> spec, Sort sort);

    default List<CombinadoHistorico> buscarPorCombinadoPeriodoAutorETipo(Long combinadoId, Long autorId,
            AcaoCombinadoHistorico tipo, Instant inicio, Instant fim) {
        Specification<CombinadoHistorico> filtro = (root, query, cb) -> {
            var predicates = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();
            predicates.add(cb.equal(root.get("combinado").get("id"), combinadoId));
            if (autorId != null) predicates.add(cb.equal(root.get("autor").get("id"), autorId));
            if (tipo != null) predicates.add(cb.equal(root.get("acao"), tipo));
            if (inicio != null) predicates.add(cb.greaterThanOrEqualTo(root.get("ocorridoEm"), inicio));
            if (fim != null) predicates.add(cb.lessThanOrEqualTo(root.get("ocorridoEm"), fim));
            return cb.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
        return findAll(filtro, Sort.by("ocorridoEm", "id").ascending());
    }
}