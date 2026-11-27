package com.nexshop.dto;

import com.nexshop.model.Shop;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.format.DateTimeFormatter;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ShopProfileResponse {

    private Long id;
    private String name;
    private String email;
    private String phone;
    private String address;
    private String logoUrl;
    private String plan;
    private String createdAt;
    private String updatedAt;

    public static ShopProfileResponse fromEntity(Shop shop) {
        if (shop == null) return null;
        DateTimeFormatter dtf = DateTimeFormatter.ISO_LOCAL_DATE_TIME;
        return ShopProfileResponse.builder()
                .id(shop.getId())
                .name(shop.getName())
                .email(shop.getEmail())
                .phone(shop.getPhone())
                .address(shop.getAddress())
                .logoUrl(shop.getLogoUrl())
                .plan(shop.getPlan())
                .createdAt(shop.getCreatedAt() != null ? shop.getCreatedAt().format(dtf) : null)
                .updatedAt(shop.getUpdatedAt() != null ? shop.getUpdatedAt().format(dtf) : null)
                .build();
    }
}

