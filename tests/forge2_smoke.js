// Evaluate on a disposable preview page. No CLI calls and no changes to any project.
(() => {
  const check = (v, why) => {if (!v) throw Error(why)};
  const id = "a".repeat(64)+".mp4";
  const clip = {src:id,a:0,b:3,volume:1,speed:1,zoom:1,x:.5,fade:0,freeze:0,look:"normal"};
  const edit = {clips:[clip],audio:[],titles:[],captions:{},format:"wide"};
  const data = {media:[{id,name:"Example.mp4",duration:3,kind:"video"}], chat:[],versions:[],markers:[],edit};
  check(ForgeTwo.valid(undefined),"1.x compatibility");
  check(ForgeTwo.valid(data),"valid media");
  data.edit.clips[0].speed = 0;
  check(!ForgeTwo.valid(data),"invalid speed");
  data.edit.clips[0].speed = 1;
  data.media[0].id = "../studio.json";
  check(!ForgeTwo.valid(data),"invalid source");
  check(document.querySelector('[data-a="nav:chat2"]'),"director navigation");
  check(document.querySelector('[data-a="nav:sequence2"]'),"sequence navigation");
  return true;
})();
