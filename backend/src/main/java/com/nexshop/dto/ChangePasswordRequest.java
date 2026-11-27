package com.nexshop.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChangePasswordRequest {

    @ToString.Exclude
    @NotBlank(message = "Current password is required")
    private String currentPassword;

    @ToString.Exclude
    @NotBlank(message = "New password is required")
    @Size(min = 8, max = 128, message = "New password must be between 8 and 128 characters")
    private String newPassword;

    @ToString.Exclude
    @NotBlank(message = "Confirm password is required")
    private String confirmPassword;
}

