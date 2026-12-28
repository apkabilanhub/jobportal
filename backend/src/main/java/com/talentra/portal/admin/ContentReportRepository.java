package com.talentra.portal.admin;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContentReportRepository extends JpaRepository<ContentReport, UUID> {
    boolean existsByReporterIdAndSubjectTypeAndSubjectIdAndStatus(UUID reporterId, ReportSubjectType subjectType,
                                                                  UUID subjectId, ContentReportStatus status);
    List<ContentReport> findByStatusOrderByCreatedAtAsc(ContentReportStatus status);
    long countByStatus(ContentReportStatus status);
    void deleteByReporterId(UUID reporterId);
}
