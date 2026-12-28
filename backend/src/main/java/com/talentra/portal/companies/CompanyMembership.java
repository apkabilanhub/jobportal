package com.talentra.portal.companies;

import com.talentra.portal.accounts.Account;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "company_memberships")
@IdClass(CompanyMembership.Key.class)
public class CompanyMembership {
    @Id @Column(name = "company_id") private UUID companyId;
    @Id @Column(name = "account_id") private UUID accountId;
    @ManyToOne(optional = false) @JoinColumn(name = "company_id", insertable = false, updatable = false) private Company company;
    @ManyToOne(optional = false) @JoinColumn(name = "account_id", insertable = false, updatable = false) private Account account;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private CompanyPermission permission;
    @ManyToOne(optional = false) @JoinColumn(name = "invited_by", nullable = false) private Account invitedBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    protected CompanyMembership() {}
    public CompanyMembership(Company company, Account account, CompanyPermission permission, Account invitedBy) {
        this.company = company;
        this.account = account;
        this.companyId = company.getId();
        this.accountId = account.getId();
        this.permission = permission;
        this.invitedBy = invitedBy;
    }
    @PrePersist void beforeInsert() { if (createdAt == null) createdAt = Instant.now(); }
    public UUID getCompanyId() { return companyId; }
    public UUID getAccountId() { return accountId; }
    public CompanyPermission getPermission() { return permission; }
    public void setPermission(CompanyPermission permission) { this.permission = permission; }
    public static class Key implements Serializable {
        public UUID companyId;
        public UUID accountId;
        public Key() {}
        public Key(UUID companyId, UUID accountId) { this.companyId = companyId; this.accountId = accountId; }
        @Override public boolean equals(Object other) {
            return other instanceof Key key && Objects.equals(companyId, key.companyId) && Objects.equals(accountId, key.accountId);
        }
        @Override public int hashCode() { return Objects.hash(companyId, accountId); }
    }
}
