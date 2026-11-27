package com.nexshop.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserPhotoResponse {

    private String message;
    private String profilePhotoUrl;
    private boolean hasProfilePhoto;
}

