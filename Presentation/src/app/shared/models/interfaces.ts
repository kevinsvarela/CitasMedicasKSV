export interface IToken {
    token : string;
    tkRef : string;
}
export interface LoginForm {
    username : string;
    password : string;
}
export interface CambioPasswordForm {
    actual : string;
    nueva : string;
    confirmacion : string;
}
