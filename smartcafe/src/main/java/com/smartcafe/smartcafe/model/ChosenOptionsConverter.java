package com.smartcafe.smartcafe.model;
import jakarta.persistence.Converter;
@Converter
public class ChosenOptionsConverter extends JsonListConverter<ChosenOption> {
    public ChosenOptionsConverter(){
        super(ChosenOption.class);
    }
}
