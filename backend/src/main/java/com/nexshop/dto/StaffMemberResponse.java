package com.nexshop.dto;

import com.nexshop.model.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.format.DateTimeFormatter;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffMemberResponse {

    private Long id;
    private String fullName;
    private String email;
    private String role;
    private boolean active;
    private String status;
    private boolean mustChangePassword;
    private String createdAt;
    private String updatedAt;

    public static StaffMemberResponse fromEntity(User user) {
        if (user == null) return null;
        DateTimeFormatter dtf = DateTimeFormatter.ISO_LOCAL_DATE_TIME;
        boolean isActive = user.isAccountActive();
        return StaffMemberResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .role(user.getRole())
                .active(isActive)
                .status(isActive ? "ACTIVE" : "INACTIVE")
                .mustChangePassword(Boolean.TRUE.equals(user.getMustChangePassword()))
                .createdAt(user.getCreatedAt() != null ? user.getCreatedAt().format(dtf) : null)
                .updatedAt(user.getUpdatedAt() != null ? user.getUpdatedAt().format(dtf) : null)
                .build();
    }
}

