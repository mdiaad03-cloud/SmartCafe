package com.smartcafe.smartcafe.model;
import jakarta.persistence.Converter;
@Converter
public class OptionGroupsConverter extends JsonListConverter<OptionGroup> {
    public OptionGroupsConverter(){
        super(OptionGroup.class);
    }
}
