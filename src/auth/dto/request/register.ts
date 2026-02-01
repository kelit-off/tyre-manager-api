import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString } from 'class-validator'

export class RegisterBodyDto {
    @ApiProperty()
    @IsEmail()
    email: string;

    @ApiProperty()
    @IsString()
    firstName: string;

    @ApiProperty()
    @IsString()
    lastName: string;

    @ApiProperty()
    @IsString()
    password: string;
}