package com.smartcafe.smartcafe.service;
// Monthly prices in EGP.
final class Plans {
    static final String BASIC="BASIC";
    static final String PRO="PRO";
    static final int BASIC_MAX_TABLES=15;
    private Plans(){
    }
    static boolean isPlan(String plan){
        return BASIC.equals(plan)||PRO.equals(plan);
    }
    static double price(String plan){
        return PRO.equals(plan)?599:299;
    }
}
