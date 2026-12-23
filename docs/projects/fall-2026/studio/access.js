(function(root, make) {
  if(typeof module==="object" && module.exports) module.exports=make();
  else root.AccessExample=make();
})(globalThis,function(){
  "use strict";
  function source(step) {
    const helper=step===2?"priceReduction":"discount";
    return `public final class Checkout {
    public static int total(int price) {
        if (price < 0) throw new IllegalArgumentException();
        return price ${step===0?"+":"-"} ${helper}(price);
    }

    ${step===0?"public":"private"} static int ${helper}(int price) {
        return price / 10;
    }
}`;
  }
  const calls=["Checkout.discount(100)","Checkout.total(100)"];
  const scenarios=[
    ["Everything is public","The helper returns 10. A test of the helper alone passes. The caller pays 110 because total adds the discount."],
    ["Fix the sign and hide the helper","The total is 90. A separate test class calling discount directly now fails to compile. Changing visibility alone would leave the arithmetic bug in place."],
    ["Rename the private helper","The public test still observes 90. The old helper name is gone. No public caller needs to know the new name."]
  ];
  return {source,calls,scenarios};
});
