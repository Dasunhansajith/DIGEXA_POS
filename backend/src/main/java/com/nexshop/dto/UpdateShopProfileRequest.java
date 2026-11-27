package com.nexshop.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateShopProfileRequest {

    @NotBlank(message = "Shop name is required")
    @Size(max = 255, message = "Shop name cannot exceed 255 characters")
    private String name;

    @NotBlank(message = "Shop email is required")
    @Email(message = "Invalid email format")
    @Size(max = 255, message = "Shop email cannot exceed 255 characters")
    private String email;

    @Size(max = 50, message = "Phone number cannot exceed 50 characters")
    private String phone;

    @Size(max = 1000, message = "Business address cannot exceed 1000 characters")
    private String address;
}

