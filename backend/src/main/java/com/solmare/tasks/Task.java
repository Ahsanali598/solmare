package com.solmare.tasks;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalTime;
import java.util.UUID;

public record Task(UUID id, String title, String detail, @JsonFormat(pattern = "HH:mm") LocalTime due, boolean urgent, boolean done) {}
