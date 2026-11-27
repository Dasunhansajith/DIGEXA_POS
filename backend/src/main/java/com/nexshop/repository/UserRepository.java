package com.nexshop.repository;

import com.nexshop.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByEmailAndIdNot(String email, Long id);

    List<User> findByShopId(Long shopId);

    List<User> findByShop_IdAndRoleIgnoreCaseOrderByCreatedAtDesc(Long shopId, String role);

    Optional<User> findByIdAndShop_Id(Long id, Long shopId);
}
