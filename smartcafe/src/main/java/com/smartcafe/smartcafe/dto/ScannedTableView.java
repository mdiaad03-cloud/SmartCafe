package com.smartcafe.smartcafe.dto;
// The answer to a scanned QR code. The slug lets the guest app show the menu even when the cafe takes no orders.
public record ScannedTableView(Integer id,int number,int seats,String status,String cafeSlug){}
