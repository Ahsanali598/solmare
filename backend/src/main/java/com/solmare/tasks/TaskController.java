package com.solmare.tasks;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tasks")
class TaskController {
    record Input(
            @NotBlank(message = "Describe the task.") @Size(max = 120, message = "Use up to 120 characters.") String title,
            @NotNull @Size(max = 80, message = "Use up to 80 characters.") String detail,
            @NotNull(message = "Enter a time.") LocalTime due,
            boolean urgent) {}

    record Done(boolean done) {}

    private final TaskService tasks;

    TaskController(TaskService tasks) {
        this.tasks = tasks;
    }

    @GetMapping
    List<Task> today() {
        return tasks.today();
    }

    @PostMapping
    Task add(@Valid @RequestBody Input input) {
        return tasks.add(input);
    }

    @PutMapping("/{id}/done")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void setDone(@PathVariable UUID id, @RequestBody Done input) {
        tasks.setDone(id, input.done());
    }
}
