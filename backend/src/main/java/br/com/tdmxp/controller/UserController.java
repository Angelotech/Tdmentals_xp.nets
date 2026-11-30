package br.com.tdmxp.controller;

import br.com.tdmxp.dto.user.UserCreateRequest;
import br.com.tdmxp.dto.user.UserResponse;
import br.com.tdmxp.repository.SubscriptionRepository;
import br.com.tdmxp.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService service;
    public  SubscriptionRepository subscriptionRepository;

    public UserController(UserService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse create(@Valid @RequestBody UserCreateRequest request) {
        return service.create(request);
    }

    @GetMapping
    public List<UserResponse> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public UserResponse findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    @GetMapping("/by-email")
    public ResponseEntity<UserResponse> buscarPorEmail(@RequestParam String email) {
        return ResponseEntity.ok(service.findByEmail(email));
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<?> listarPorUsuario(@PathVariable Long userId) {
        var lista = subscriptionRepository.findByUserId(userId).stream()
                .map(sub -> java.util.Map.of(
                        "id", sub.getId(),
                        "cidade", sub.getCityFilter() != null ? sub.getCityFilter() : "",
                        "uf", sub.getRegionFilter() != null ? sub.getRegionFilter() : "",
                        "categoryFilter", sub.getCategoryFilter() != null ? sub.getCategoryFilter().name() : ""
                ))
                .toList();
        return ResponseEntity.ok(lista);
    }
}
