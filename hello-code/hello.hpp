#ifndef HELLO_H
#define HELLO_H

#include <string>

#ifndef USER_ID
#define USER_ID 0
#endif

inline std::string hello_user() {
    return "Hello User " + std::to_string(USER_ID);
}

#endif