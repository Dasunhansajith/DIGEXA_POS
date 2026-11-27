package com.nexshop.repository;

import com.nexshop.model.Customer;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CustomerRepository extends JpaRepository<Customer, Long>, JpaSpecificationExecutor<Customer> {

    Optional<Customer> findByIdAndShop_Id(Long id, Long shopId);

    Optional<Customer> findByIdAndShop_IdAndIsDeletedFalse(Long id, Long shopId);

    List<Customer> findAllByShop_IdAndPhoneAndIsDeletedFalse(Long shopId, String phone);

    boolean existsByShop_IdAndPhoneAndIsDeletedFalse(Long shopId, String phone);
}

