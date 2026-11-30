#include <unistd.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <string.h>
static const char *url="https://cayeasgameclubhouse.site/";
int main(int argc,char **argv) {
 if(argc>1&&!strcmp(argv[1],"--version")){puts("Cayea’s Game Clubhouse desktop client 0.2.0");return 0;}
 char app[512];snprintf(app,sizeof(app),"--app=%s",url);
 const char *browsers[]={"microsoft-edge-stable","microsoft-edge","google-chrome-stable","google-chrome","chromium","chromium-browser"};
 for(size_t i=0;i<sizeof(browsers)/sizeof(browsers[0]);i++){
  pid_t child=fork();if(child==0){execlp(browsers[i],browsers[i],app,(char*)NULL);_exit(127);}
  if(child<0)continue;
  int status;
  if(waitpid(child,&status,0)<0)continue;
  if(WIFEXITED(status)&&WEXITSTATUS(status)==127)continue;
  return WIFEXITED(status)?WEXITSTATUS(status):0;
 }
 execlp("xdg-open","xdg-open",url,(char*)NULL);fputs("Open the private Clubhouse URL in an internet-connected browser.\n",stderr);return 1;
}
