package com.smartcafe.smartcafe.config;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import lombok.Getter;
import lombok.Setter;
// The WhatsApp gateway of the daily message: app.ultramsg.instance and app.ultramsg.token.
@Component
@ConfigurationProperties("app.ultramsg")
@Getter
@Setter
public class UltraMsgProperties {
    private String instance="";
    private String token="";
    private String url="https://api.ultramsg.com";
    public boolean isOn(){
        return !instance.isBlank()&&!token.isBlank();
    }
}
