package com.smartcafe.smartcafe.model;
import java.util.List;
import jakarta.persistence.AttributeConverter;
import tools.jackson.databind.JavaType;
import tools.jackson.databind.json.JsonMapper;
abstract class JsonListConverter<T> implements AttributeConverter<List<T>,String> {
    private static final JsonMapper JSON=JsonMapper.builder().build();
    private final JavaType type;
    JsonListConverter(Class<T> element){
        type=JSON.getTypeFactory().constructCollectionType(List.class, element);
    }
    @Override
    public String convertToDatabaseColumn(List<T> list){
        return list==null||list.isEmpty()?null:JSON.writeValueAsString(list);
    }
    @Override
    public List<T> convertToEntityAttribute(String json){
        return json==null||json.isBlank()?List.of():JSON.readValue(json, type);
    }
}
