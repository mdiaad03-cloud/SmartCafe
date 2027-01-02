package com.smartcafe.smartcafe.service;
import java.security.SecureRandom;
// Passwords the server makes for a cafe owner, without characters that look alike (0 O 1 l I).
final class Passwords {
    private static final String ALPHABET="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    private static final int LENGTH=12;
    private static final SecureRandom RANDOM=new SecureRandom();
    private Passwords(){
    }
    static String generate(){
        StringBuilder password=new StringBuilder();
        for(int i=0;i<LENGTH;i++){
            password.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return password.toString();
    }
}
