package com.nexshop.service;

import com.nexshop.dto.LoginRequest;
import com.nexshop.dto.LoginResponse;
import com.nexshop.model.User;
import com.nexshop.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LoginService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Autowired
    public LoginService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public LoginResponse authenticate(LoginRequest request) {
        // 1. Normalize the login email using trim() and toLowerCase()
        String normalizedEmail = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
        if (normalizedEmail.isEmpty() || request.getPassword() == null) {
            throw new IllegalArgumentException("Invalid email or password");
        }

        // 2. Find the user by email using UserRepository
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        // 3. Verify the submitted password using passwordEncoder.matches() before checking active state
        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password");
        }

        // 4. Reject deactivated / disabled accounts
        if (!user.isAccountActive()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Your account has been deactivated. Please contact your shop owner."
            );
        }

        // 5. Retrieve shop ID from authenticated user's shop entity
        Long shopId = user.getShop() != null ? user.getShop().getId() : null;

        // 6. Generate JWT token only after successful password verification & active-status check
        String accessToken = jwtService.generateToken(user.getId(), shopId, user.getEmail(), user.getRole());

        // 7. Return safe LoginResponse with user details and Bearer token
        return LoginResponse.builder()
                .userId(user.getId())
                .shopId(shopId)
                .fullName(user.getFullName())
                .email(user.getEmail())
                .role(user.getRole())
                .mustChangePassword(Boolean.TRUE.equals(user.getMustChangePassword()))
                .message("Login successful")
                .accessToken(accessToken)
                .tokenType("Bearer")
                .build();
    }
}
