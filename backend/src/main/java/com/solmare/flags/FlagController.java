package com.solmare.flags;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class FlagController {
    record Change(boolean on) {}

    private final FeatureFlags flags;

    FlagController(FeatureFlags flags) {
        this.flags = flags;
    }

    @GetMapping("/api/flags")
    List<FeatureFlags.Flag> list() {
        return flags.list();
    }

    @PutMapping("/api/admin/flags/{key}")
    List<FeatureFlags.Flag> set(@PathVariable String key, @RequestBody Change change) {
        return flags.set(key, change.on());
    }
}
