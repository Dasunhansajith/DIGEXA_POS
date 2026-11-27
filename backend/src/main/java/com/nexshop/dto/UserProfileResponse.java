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
public class UserProfileResponse {

    private Long id;
    private String fullName;
    private String email;
    private String role;
    private Long shopId;
    private String profilePhotoUrl;
    private boolean hasProfilePhoto;
    private boolean mustChangePassword;
    private String createdAt;
    private String updatedAt;
    private String accessToken;
    private String tokenType;

    public static UserProfileResponse fromEntity(User user) {
        if (user == null) return null;
        DateTimeFormatter dtf = DateTimeFormatter.ISO_LOCAL_DATE_TIME;
        boolean hasPhoto = user.getProfilePhotoKey() != null && !user.getProfilePhotoKey().isBlank();
        return UserProfileResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .role(user.getRole())
                .shopId(user.getShop() != null ? user.getShop().getId() : null)
                .profilePhotoUrl(hasPhoto ? "/api/users/me/photo" : null)
                .hasProfilePhoto(hasPhoto)
                .mustChangePassword(Boolean.TRUE.equals(user.getMustChangePassword()))
                .createdAt(user.getCreatedAt() != null ? user.getCreatedAt().format(dtf) : null)
                .updatedAt(user.getUpdatedAt() != null ? user.getUpdatedAt().format(dtf) : null)
                .build();
    }
}

