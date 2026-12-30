package com.solmare.common.security;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Encrypts sensitive fields with AES-256-GCM, which also detects tampering. */
@Component
public class FieldCipher {
    private static final int NONCE = 12;
    private static final String VERSION = "v1:";
    private final SecretKeySpec key;
    private final SecureRandom random = new SecureRandom();

    FieldCipher(@Value("${solmare.encryption-key}") String base64Key) {
        byte[] bytes = Base64.getDecoder().decode(base64Key.strip());
        if (bytes.length != 32) throw new IllegalStateException("Set FIELD_ENCRYPTION_KEY to 32 random bytes in base64. See .env.example.");
        key = new SecretKeySpec(bytes, "AES");
    }

    /** The context, such as the record id and field name, ties the value to one place. Copied elsewhere, it will not decrypt. */
    public String encrypt(String plain, String context) {
        if (plain == null || plain.isEmpty()) return null;
        byte[] nonce = new byte[NONCE];
        random.nextBytes(nonce);
        byte[] sealed = run(Cipher.ENCRYPT_MODE, nonce, context, plain.getBytes(StandardCharsets.UTF_8));
        return VERSION + Base64.getEncoder().encodeToString(ByteBuffer.allocate(NONCE + sealed.length).put(nonce).put(sealed).array());
    }

    public String decrypt(String stored, String context) {
        if (stored == null) return "";
        byte[] all = Base64.getDecoder().decode(stored.substring(VERSION.length()));
        byte[] nonce = java.util.Arrays.copyOf(all, NONCE);
        return new String(run(Cipher.DECRYPT_MODE, nonce, context, java.util.Arrays.copyOfRange(all, NONCE, all.length)), StandardCharsets.UTF_8);
    }

    private byte[] run(int mode, byte[] nonce, String context, byte[] input) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(mode, key, new GCMParameterSpec(128, nonce));
            cipher.updateAAD(context.getBytes(StandardCharsets.UTF_8));
            return cipher.doFinal(input);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("A protected field could not be processed", e);
        }
    }
}
