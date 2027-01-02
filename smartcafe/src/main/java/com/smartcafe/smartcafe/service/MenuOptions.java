package com.smartcafe.smartcafe.service;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import com.smartcafe.smartcafe.exception.BusinessException;
import com.smartcafe.smartcafe.model.ChosenOption;
import com.smartcafe.smartcafe.model.MenuItem;
import com.smartcafe.smartcafe.model.OptionChoice;
import com.smartcafe.smartcafe.model.OptionGroup;
// The rules for menu item options like size and extras.
final class MenuOptions {
    private static final int MAX_GROUPS=6;
    private static final int MAX_CHOICES=12;
    private static final int MAX_NAME=40;
    private static final double MAX_PRICE=10000;
    private MenuOptions(){
    }
    static List<OptionGroup> clean(List<OptionGroup> groups,List<OptionGroup> known){
        if(groups.size()>MAX_GROUPS){
            throw new BusinessException("an item can have at most "+MAX_GROUPS+" option groups");
        }
        Set<String> free=new HashSet<>();
        for(OptionGroup group:known){
            free.add(group.id());
            group.choices().forEach(choice->free.add(choice.id()));
        }
        List<OptionGroup> cleaned=new ArrayList<>();
        for(OptionGroup group:groups){
            if(group==null||group.choices()==null||group.choices().isEmpty()||group.choices().size()>MAX_CHOICES){
                throw new BusinessException("an option group needs 1 to "+MAX_CHOICES+" choices");
            }
            List<OptionChoice> choices=new ArrayList<>();
            for(OptionChoice choice:group.choices()){
                if(choice==null){
                    throw new BusinessException("option name is required");
                }
                if(!Double.isFinite(choice.price())||choice.price()<0||choice.price()>MAX_PRICE){
                    throw new BusinessException("option price must be between 0 and 10000");
                }
                choices.add(new OptionChoice(keepId(choice.id(), free), name(choice.name()), nameAr(choice.nameAr()), Money.of(choice.price()).doubleValue()));
            }
            cleaned.add(new OptionGroup(keepId(group.id(), free), name(group.name()), nameAr(group.nameAr()), group.required(), group.multiple(), choices));
        }
        return cleaned;
    }
    private static String name(String name){
        return Texts.required(name, MAX_NAME, "option name");
    }
    private static String nameAr(String nameAr){
        return Texts.optional(nameAr, MAX_NAME, "option name");
    }
    // A removed id is never given to a new choice, so an old cart line can not turn into something else.
    private static String keepId(String id,Set<String> free){
        return id!=null&&free.remove(id)?id:UUID.randomUUID().toString().substring(0, 13);
    }
    static List<OptionChoice> choose(MenuItem menuItem,List<String> choiceIds){
        if(choiceIds.size()>MAX_GROUPS*MAX_CHOICES||choiceIds.stream().anyMatch(id->id==null||id.isBlank())){
            throw new BusinessException("invalid option");
        }
        Set<String> wanted=new HashSet<>(choiceIds);
        if(wanted.size()!=choiceIds.size()){
            throw new BusinessException("invalid option");
        }
        List<OptionChoice> chosen=new ArrayList<>();
        for(OptionGroup group:menuItem.getOptions()){
            List<OptionChoice> inGroup=group.choices().stream().filter(choice->wanted.remove(choice.id())).toList();
            if(group.required()&&inGroup.isEmpty()){
                throw new BusinessException("choose an option for "+group.name());
            }
            if(!group.multiple()&&inGroup.size()>1){
                throw new BusinessException("invalid option");
            }
            chosen.addAll(inGroup);
        }
        if(!wanted.isEmpty()){
            throw new BusinessException("invalid option");
        }
        return chosen;
    }
    static BigDecimal unitPrice(MenuItem menuItem,List<OptionChoice> chosen){
        BigDecimal price=Money.of(menuItem.getPrice());
        for(OptionChoice choice:chosen){
            price=price.add(Money.of(choice.price()));
        }
        return price;
    }
    static List<ChosenOption> names(List<OptionChoice> chosen){
        return chosen.stream().map(choice->new ChosenOption(choice.name(), choice.nameAr(), choice.price())).toList();
    }
}
